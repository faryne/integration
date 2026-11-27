package av

import (
	"context"
	"strings"

	avEntity "faryne.dev/model/entity/opendata/av"
	avRepo "faryne.dev/repository/av"
)

const (
	// makerNoFillMaker／makerNoFillPrefix 寫入範圍：2026-11-27 決定先只補 Prestige（DMM 番號前綴 118，9,585 部）。
	// 同樣前綴 118 的 ZETTON 等其他片商不在範圍內；要擴大時改這裡並重跑 dry-run 確認部數
	makerNoFillMaker  = "プレステージ"
	makerNoFillPrefix = "118"
)

// makerNoFillResult 寫入結果
type makerNoFillResult struct {
	Written    int // 寫入 MySQL＋ES
	Conflicts  int // 推出來的番號已被其他作品使用（例：MGStage 已有同一部），略過
	Duplicates int // 同一次執行裡兩部推出同一個番號（DMM 重複上架），只寫第一部
}

// makerNoFillTarget 這部要不要補、補什麼：片商與前綴在範圍內、番號解析得了、序號後面沒有字母後綴（重製版等，官方番號不確定）
func makerNoFillTarget(v avEntity.RawVideo) (string, bool) {
	if len(v.Makers) == 0 || v.Makers[0] != makerNoFillMaker || dmmNoPrefix(v.No) != makerNoFillPrefix {
		return "", false
	}
	k, ok := parseDMMNo(v.No)
	if !ok || k.Suffix != "" {
		return "", false
	}
	return k.String(), true
}

// fillMakerNos 把寫入範圍的作品補上 maker_no：每批先查番號有沒有被其他作品用掉，再寫 MySQL info 與 ES。
// 寫完的文件不再符合「maker_no 空著」，但游標是依 no 往後走，不會漏也不會重複
func fillMakerNos(ctx context.Context) (makerNoFillResult, error) {
	var r makerNoFillResult
	if !videoWritesAllowed() {
		return r, ErrVideoWritesDisabled
	}
	repo, idx, seen := avRepo.NewDMMVideo(), avRepo.NewVideoIndex(), map[string]bool{}
	err := scanEmptyMakerNo(ctx, func(rows []avEntity.RawVideo) error {
		targets := map[int]string{}
		var makerNos []string
		for _, v := range rows {
			no, ok := makerNoFillTarget(v)
			if !ok {
				continue
			}
			if seen[no] {
				r.Duplicates++
				continue
			}
			seen[no], targets[v.Vid] = true, no
			makerNos = append(makerNos, no)
		}
		if len(targets) == 0 {
			return nil
		}
		hits, err := idx.FindByMakerNoCandidates(ctx, makerNos, nil)
		if err != nil {
			return err
		}
		taken := map[string]bool{}
		for _, h := range hits {
			taken[strings.ToUpper(h.MakerNo)] = true
		}
		for vid, no := range targets {
			if taken[no] {
				delete(targets, vid)
				r.Conflicts++
			}
		}
		// 先寫 MySQL 再寫 ES：中途失敗重跑時，ES 還空著的會再被掃到，MySQL 重寫同一個值無害
		if err := repo.SetMakerNos(targets); err != nil {
			return err
		}
		if err := idx.SetMakerNos(ctx, targets); err != nil {
			return err
		}
		r.Written += len(targets)
		return nil
	})
	return r, err
}
