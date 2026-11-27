package av

import (
	"cmp"
	"context"
	"fmt"
	"maps"
	"slices"
	"strings"

	avEntity "faryne.dev/model/entity/opendata/av"
	avRepo "faryne.dev/repository/av"
	"faryne.dev/service/log"

	"go.uber.org/zap"
)

// 一次性：補 maker_no 空著的舊文件（主要是 2021 年撤出 FANZA 的 Prestige 9,591 部），從 DMM 內部番號推官方番號。
// 規格見 DevelopDocuments/opendata/MGStage資料源_2026-11-27.md P2。
// 推法會把數字前綴一律去掉：118abw00060 → ABW-060 是對的（118 是 DMM 的片商代碼），
// 但素人系的前綴是官方番號的一部分（300MIUM-123），去掉就錯，所以先 dry-run 依「片商＋前綴」分組看過再決定寫入範圍。
// 2026-11-27 dry-run 後決定先只寫 Prestige（makerNoFillTarget），寫入見 maker_no_fill_write.go

const (
	makerNoFillBatch = 1000
	// makerNoFillTopGroups dry-run 印前幾組；其餘只算進前綴類型的小計
	makerNoFillTopGroups = 100
	makerNoFillSamples   = 3
)

// makerNoFillGroup dry-run 的一組：同片商、同 DMM 番號前綴
type makerNoFillGroup struct {
	Maker, Prefix string
	Count         int
	Samples       []string // 「DMM 番號 → 推出來的官方番號」
}

// makerNoFillSummary dry-run 統計
type makerNoFillSummary struct {
	Total, Unparsed int
	Targets         int // 符合寫入範圍（makerNoFillTarget）的部數
	UnparsedSamples []string
	PrefixKinds     map[string]int // 無前綴／數字前綴／h_ 前綴
	Suffixes        map[string]int // 序號後面的字母後綴（AI、R、D…）：多半是重製版、特殊版，推出來的番號要另外確認
	Groups          map[[2]string]*makerNoFillGroup
}

func newMakerNoFillSummary() *makerNoFillSummary {
	return &makerNoFillSummary{PrefixKinds: map[string]int{}, Suffixes: map[string]int{}, Groups: map[[2]string]*makerNoFillGroup{}}
}

// add 一部影片算進統計
func (s *makerNoFillSummary) add(v avEntity.RawVideo) {
	s.Total++
	k, ok := parseDMMNo(v.No)
	if !ok {
		s.Unparsed++
		if len(s.UnparsedSamples) < 20 {
			s.UnparsedSamples = append(s.UnparsedSamples, v.No)
		}
		return
	}
	if _, ok := makerNoFillTarget(v); ok {
		s.Targets++
	}
	prefix := dmmNoPrefix(v.No)
	s.PrefixKinds[dmmNoPrefixKind(prefix)]++
	if k.Suffix != "" {
		s.Suffixes[k.Suffix]++
	}
	maker := "(無片商)"
	if len(v.Makers) > 0 {
		maker = v.Makers[0]
	}
	key := [2]string{maker, prefix}
	g := s.Groups[key]
	if g == nil {
		g = &makerNoFillGroup{Maker: maker, Prefix: prefix}
		s.Groups[key] = g
	}
	g.Count++
	if len(g.Samples) < makerNoFillSamples {
		g.Samples = append(g.Samples, v.No+" → "+k.String())
	}
}

// dmmNoPrefixKind 前綴類型：決定能不能直接去掉的主要依據
func dmmNoPrefixKind(prefix string) string {
	switch {
	case prefix == "":
		return "無前綴"
	case strings.HasPrefix(prefix, "h_"):
		return "h_ 前綴"
	default:
		return "數字前綴"
	}
}

// RunFillMakerNo 排程入口（-cmd av-fill-maker-no）：-dryRun 1 只印分組統計；不帶就把寫入範圍（makerNoFillTarget）的寫進 MySQL＋ES
func RunFillMakerNo(dryRun bool) {
	ctx := context.Background()
	if !dryRun {
		r, err := fillMakerNos(ctx)
		fmt.Printf("寫入 %d 部；番號已被其他作品使用而略過 %d 部、同一番號重複推出而略過 %d 部\n", r.Written, r.Conflicts, r.Duplicates)
		if err != nil {
			log.Logger().Error("Fill maker_no failed: "+err.Error(), zap.Int("written", r.Written))
		}
		return
	}
	s := newMakerNoFillSummary()
	err := scanEmptyMakerNo(ctx, func(rows []avEntity.RawVideo) error {
		for _, v := range rows {
			s.add(v)
		}
		return nil
	})
	if err != nil {
		log.Logger().Error("Fill maker_no dry-run failed: "+err.Error(), zap.Int("scanned", s.Total))
		return
	}
	printMakerNoFillSummary(s)
}

// scanEmptyMakerNo 分批掃 maker_no 空著的影片，每批交給 fn；游標沒前進就停，避免 ES 回應異常時無窮迴圈
func scanEmptyMakerNo(ctx context.Context, fn func(rows []avEntity.RawVideo) error) error {
	idx, scanned := avRepo.NewVideoIndex(), 0
	for after := ""; ; {
		rows, next, err := idx.EmptyMakerNoVideos(ctx, after, makerNoFillBatch)
		if err != nil {
			return err
		}
		if len(rows) == 0 {
			return nil
		}
		if next == after {
			return fmt.Errorf("cursor stuck at %q", after)
		}
		if err := fn(rows); err != nil {
			return err
		}
		scanned += len(rows)
		after = next
		log.Logger().Info("Fill maker_no progress", zap.Int("scanned", scanned), zap.String("after", after))
	}
}

// printMakerNoFillSummary 印出總數、前綴類型小計、前 makerNoFillTopGroups 組（依部數多到少）與解析不了的樣本
func printMakerNoFillSummary(s *makerNoFillSummary) {
	fmt.Printf("maker_no 空著：%d 部，番號解析不了：%d 部，符合寫入範圍：%d 部\n", s.Total, s.Unparsed, s.Targets)
	for _, kind := range []string{"無前綴", "數字前綴", "h_ 前綴"} {
		fmt.Printf("  %s：%d 部\n", kind, s.PrefixKinds[kind])
	}
	suffixes := slices.SortedFunc(maps.Keys(s.Suffixes), func(a, b string) int { return s.Suffixes[b] - s.Suffixes[a] })
	fmt.Printf("  帶字母後綴：%d 種，前 20 種：", len(suffixes))
	for _, suf := range suffixes[:min(len(suffixes), 20)] {
		fmt.Printf("%s=%d ", suf, s.Suffixes[suf])
	}
	fmt.Println()
	groups := make([]*makerNoFillGroup, 0, len(s.Groups))
	for _, g := range s.Groups {
		groups = append(groups, g)
	}
	slices.SortFunc(groups, func(a, b *makerNoFillGroup) int { return cmp.Or(b.Count-a.Count, strings.Compare(a.Maker, b.Maker)) })
	fmt.Printf("\n片商｜前綴｜部數｜樣本（共 %d 組，列前 %d 組）\n", len(groups), makerNoFillTopGroups)
	for _, g := range groups[:min(len(groups), makerNoFillTopGroups)] {
		fmt.Printf("%s｜%s｜%d｜%s\n", g.Maker, cmp.Or(g.Prefix, "-"), g.Count, strings.Join(g.Samples, "、"))
	}
	if len(s.UnparsedSamples) > 0 {
		fmt.Printf("\n解析不了的樣本：%s\n", strings.Join(s.UnparsedSamples, "、"))
	}
}
