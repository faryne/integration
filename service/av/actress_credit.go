package av

import (
	"context"
	"encoding/json"
	"fmt"
	"slices"
	"strconv"
	"time"

	avEntity "faryne.dev/model/entity/opendata/av"
	avRepo "faryne.dev/repository/av"
	"faryne.dev/service/log"

	"go.uber.org/zap"
	"gorm.io/gorm"
)

// 空白女優排程：掃全部帶 actress_ids 的影片，幫 xcity 與手動上稿都沒有的人建一筆只有名字的資料（domain credit、aid＝DMM 女優 ID），
// 讓她有女優頁、搜得到；名字後來被正式女優用掉的就移除，追蹤與討論改掛過去。
// 每天全量掃一次（約 28 萬部，_source 只取出演欄位），不另外做增量；第一次跑就是回補。
// 跟 xcity 同步一樣：DB 一律寫，ES 只在 actressWritesAllowed 時寫（本機與 prod 共用 ES）

const (
	creditScanBatch = 5000
	// creditWriteBatch 一批寫幾位（ES _bulk＋DB INSERT IGNORE）
	creditWriteBatch = 1000
	// creditDryRunTop dry-run 印出作品數最多的前幾位
	creditDryRunTop = 30
)

// RunCreditActressesCron 排程入口（-cmd av-actress-credits）：-dryRun 1 只印出會建／移除誰，不寫入
func RunCreditActressesCron(dryRun bool) {
	startedAt := time.Now()
	p, err := SyncCreditActresses(context.Background(), dryRun)
	if err != nil {
		log.Logger().Error("Sync credit actresses failed", zap.Error(err))
		return
	}
	if dryRun {
		printCreditPlan(p)
		return
	}
	log.Logger().Info("Sync credit actresses finished",
		zap.Int("found", p.Found), zap.Int("created", len(p.Create)), zap.Int("retired", len(p.Retire)),
		zap.Int("named", p.Named), zap.Int("mapped", p.Mapped), zap.Strings("stuck", p.Stuck),
		zap.Duration("elapsed", time.Since(startedAt)),
	)
}

// SyncCreditActresses 掃出演名單、算出要建／移除的空白女優；dryRun 為 false 才寫入
func SyncCreditActresses(ctx context.Context, dryRun bool) (*creditPlan, error) {
	found, err := scanCreditNames(ctx)
	if err != nil {
		return nil, err
	}
	repo := avRepo.NewDMMActress()
	known, err := repo.FindByDomains(actressSearchDomains)
	if err != nil {
		return nil, err
	}
	credits, err := repo.FindByDomains([]string{avEntity.ActressDomainCredit})
	if err != nil {
		return nil, err
	}
	maps, err := avRepo.NewDMMActressMap().FindAll()
	if err != nil {
		return nil, err
	}
	mapped := make(map[string]avRepo.ActressKey, len(maps))
	for _, m := range maps {
		mapped[m.DMMID] = avRepo.ActressKey{Domain: m.Domain, ID: m.AID}
	}
	existing := make(map[int]avEntity.DMMActress, len(credits))
	for _, row := range credits {
		existing[row.ID] = row
	}

	p := planCredits(found, actressKnownNames(known), mapped, existing)
	if dryRun {
		return &p, nil
	}
	if err := createCreditActresses(ctx, repo, p.Create); err != nil {
		return &p, err
	}
	for _, r := range p.Retire {
		if err := retireCreditActress(ctx, repo, r); err != nil {
			return &p, fmt.Errorf("retire %s: %w", actressKey(r.Row.Domain, r.Row.ID), err)
		}
	}
	return &p, nil
}

// scanCreditNames 分批掃帶 actress_ids 的影片，收集每個 DMM ID 的寫法；游標沒前進就停，避免 ES 回應異常時無窮迴圈
func scanCreditNames(ctx context.Context) (map[int]creditName, error) {
	found, idx := map[int]creditName{}, avRepo.NewVideoIndex()
	for after := 0; ; {
		rows, next, err := idx.CreditedVideos(ctx, after, creditScanBatch)
		if err != nil {
			return nil, err
		}
		if len(rows) == 0 {
			return found, nil
		}
		if next <= after {
			return nil, fmt.Errorf("credited videos cursor stuck at %d", after)
		}
		collectCreditNames(rows, found)
		after = next
	}
}

// createCreditActresses 分批寫入：每批先寫 ES 再寫 DB（已有的略過）。
// DB 有資料列就當作建過，所以 ES 一定要先寫：中途失敗時，下次排程看 DB 沒有這筆會整筆重寫，不會留下 ES 少了的人
func createCreditActresses(ctx context.Context, repo *avRepo.RepositoryDMMActress, list []creditName) error {
	now := time.Now()
	for batch := range slices.Chunk(list, creditWriteBatch) {
		rows := make([]avEntity.DMMActress, 0, len(batch))
		docs := make([]actressIndexDocument, 0, len(batch))
		for _, c := range batch {
			doc := actressIndexDocument{Domain: avEntity.ActressDomainCredit, AID: c.AID, ActressFields: avEntity.ActressFields{
				Name: c.Name, Aliases: nonNil(c.Aliases), Interests: []string{}, Links: []avEntity.ActressLink{},
			}}
			info, _ := json.Marshal(doc.ActressFields)
			rows = append(rows, avEntity.DMMActress{ID: c.AID, Domain: doc.Domain, Name: c.Name, Info: string(info), CreatedAt: now, UpdatedAt: now})
			docs = append(docs, doc)
		}
		if actressWritesAllowed() {
			if err := putActressDocuments(ctx, docs); err != nil {
				return err
			}
		}
		if err := repo.CreateIgnore(rows); err != nil {
			return err
		}
	}
	return nil
}

// retireCreditActress 移除一位空白女優：追蹤、討論改掛到正式女優，刪 DB 列與 ES 文件。
// ES 刪除放在交易裡，失敗就整筆回滾（不然 ES 還搜得到、頁面卻開不了）
func retireCreditActress(ctx context.Context, repo *avRepo.RepositoryDMMActress, r creditRetire) error {
	from := r.Row.Domain + ":" + strconv.Itoa(r.Row.ID)
	to := r.Target.Domain + ":" + strconv.Itoa(r.Target.ID)
	return repo.GetDB().Transaction(func(tx *gorm.DB) error {
		if err := avRepo.NewJoyuFollow().MoveValue(tx, avEntity.FollowKindActress, from, to); err != nil {
			return err
		}
		if err := avRepo.NewJoyuComment().MoveTarget(tx, avEntity.CommentTargetActress, from, to); err != nil {
			return err
		}
		if err := repo.DeleteByKey(tx, r.Row.Domain, r.Row.ID); err != nil {
			return err
		}
		if !actressWritesAllowed() {
			return nil
		}
		return deleteActressDocument(ctx, r.Row.Domain, r.Row.ID)
	})
}

// printCreditPlan dry-run 輸出：數量、作品數分布、作品最多的前幾位、要移除與卡住的
func printCreditPlan(p *creditPlan) {
	fmt.Printf("出演名單上的 DMM ID：%d\n要建：%d　名字已有正式女優：%d　對照表已指定：%d\n", p.Found, len(p.Create), p.Named, p.Mapped)
	var one, few, many int
	for _, c := range p.Create {
		switch {
		case c.Count == 1:
			one++
		case c.Count < 5:
			few++
		default:
			many++
		}
	}
	fmt.Printf("要建的作品數分布：1 部 %d、2～4 部 %d、5 部以上 %d\n", one, few, many)
	top := slices.Clone(p.Create)
	slices.SortFunc(top, func(a, b creditName) int { return b.Count - a.Count })
	fmt.Printf("作品數最多的前 %d 位：\n", creditDryRunTop)
	for _, c := range top[:min(creditDryRunTop, len(top))] {
		fmt.Printf("  credit-%d %s（%d 部）%v\n", c.AID, c.Name, c.Count, c.Aliases)
	}
	fmt.Printf("要移除：%d\n", len(p.Retire))
	for _, r := range p.Retire {
		fmt.Printf("  %s %s → %s\n", actressKey(r.Row.Domain, r.Row.ID), r.Row.Name, actressKey(r.Target.Domain, r.Target.ID))
	}
	fmt.Printf("不自動處理：%d\n", len(p.Stuck))
	for _, s := range p.Stuck {
		fmt.Println("  " + s)
	}
}
