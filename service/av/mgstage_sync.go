package av

import (
	"context"
	"fmt"
	"slices"
	"time"

	avRepo "faryne.dev/repository/av"
	"faryne.dev/service/dmm"
	"faryne.dev/service/log"
	"faryne.dev/service/mgstage"
	"go.uber.org/zap"
)

const (
	// MGStageVideoSyncSchedule 每天 04:00 同步近 mgstageSyncRecentDays 天：錯開 DMM 03:00 那一輪，
	// 兩邊依序跑才不會同時把同一部片建成兩筆（DMM 先寫，MGStage 判斷重複時就看得到）
	MGStageVideoSyncSchedule = "0 4 * * *"
	// mgstageSyncRecentDays 每日同步往回幾天（含今天）：MGStage 會補上前幾天的作品
	mgstageSyncRecentDays = 3
	// mgstageSyncMaxPages 一天正常 1～2 頁，設上限只是防分頁異常時無窮迴圈
	mgstageSyncMaxPages = 50
)

// RunMGStageVideoSync 排程與手動共用入口：沒帶 dayFrom 就同步近 3 天（東京時間），手動可用 -dayFrom／-dayTo（含）回補。
// dryRun 只看清單頁、印出每部是新增還是站內已有，不抓商品頁、不寫 DB／ES（本機確認判斷重複對不對用；讀的是正式的 dmmvideos）
func RunMGStageVideoSync(dayFrom, dayTo string, dryRun bool) {
	if dayFrom == "" {
		today := time.Now().In(mgstage.Tokyo)
		dayFrom, dayTo = today.AddDate(0, 0, 1-mgstageSyncRecentDays).Format(time.DateOnly), today.Format(time.DateOnly)
	}
	syncVideoRange("MGStage", dayFrom, dayTo, func(ctx context.Context, date string) (VideoSyncResult, error) {
		return SyncMGStageVideosByDate(ctx, date, dryRun)
	})
}

// SyncMGStageVideosByDate 抓 MGStage 某個配信日（YYYY-MM-DD）的全部作品，站內沒有的才寫進 MySQL dmm＋ES（P1 只補缺）
func SyncMGStageVideosByDate(ctx context.Context, date string, dryRun bool) (VideoSyncResult, error) {
	var result VideoSyncResult
	repo := avRepo.NewDMMVideo()
	for page := 1; page <= mgstageSyncMaxPages; page++ {
		if err := ctx.Err(); err != nil {
			return result, err
		}
		nos, err := mgstage.SearchByRange(date, date, page)
		if err != nil {
			return result, fmt.Errorf("fetch page %d: %w", page, err)
		}
		if len(nos) == 0 {
			break
		}
		result.Fetched += len(nos)
		split, err := splitDMMDuplicates(ctx, nos)
		if err != nil {
			return result, fmt.Errorf("check duplicates page %d: %w", page, err)
		}
		result.Duplicated += len(split.Dups)
		result.Skipped += len(split.Unparsed)
		if dryRun {
			printMGStageDryRun(date, split)
			result.Indexed += len(split.Fresh)
		} else if err := syncMGStageFresh(ctx, repo, split, &result); err != nil {
			return result, fmt.Errorf("page %d: %w", page, err)
		}
		// 不滿一頁就是最後一頁，省掉一次空頁請求
		if len(nos) < mgstage.SearchPageSize {
			break
		}
	}
	return result, nil
}

// syncMGStageFresh 抓站內沒有的那幾部的商品頁寫入，並刪掉被 DMM 取代的 MGStage 文件
func syncMGStageFresh(ctx context.Context, repo *avRepo.RepositoryDMMVideo, split mgstageSplit, result *VideoSyncResult) error {
	// 每日同步不區分查無與抓不到，一律算失敗
	products, failed, notFound := mgstage.FetchProducts(split.Fresh)
	failed = append(failed, notFound...)
	result.Failed += len(failed)
	// 重複的不抓商品頁，所以「明細過半失敗」要跟實際抓的部數比，不能跟整頁比
	if len(failed)*2 > len(split.Fresh) {
		return errVideoDetailsMostlyFailed
	}
	videos, err := mgstageVideos(ctx, products)
	if err != nil {
		return fmt.Errorf("convert: %w", err)
	}
	// 沒有配信日的一律不寫，避免出現 0001/01/01（跟 DMM 一致）
	valid := slices.DeleteFunc(videos, func(v dmm.DmmVideo) bool { return v.VodDate == "" })
	result.Skipped += len(videos) - len(valid)
	n, err := persistVideos(ctx, repo, valid, false)
	result.Indexed += n
	if err != nil {
		return fmt.Errorf("persist: %w", err)
	}
	return deleteMGStageTwins(ctx, split.Twins)
}

// mgstageVideos 一批商品頁轉成 ES 文件；FANZA 標籤白名單一批查一次
func mgstageVideos(ctx context.Context, products []mgstage.Product) ([]dmm.DmmVideo, error) {
	known, err := mgstageKnownTags(ctx, products)
	if err != nil {
		return nil, err
	}
	videos := make([]dmm.DmmVideo, len(products))
	for i, p := range products {
		videos[i] = mgstageToVideo(p, known)
	}
	return videos, nil
}

// deleteMGStageTwins 刪掉 DMM 也上架了的 MGStage 文件（DMM 為準）。跟預約作品被取消一樣只刪 ES，MySQL 那列留著無害。
// 只有每日同步的近 3 天會重抓到，DMM 晚超過這個範圍才上架的仍會重複（規格〈已知風險〉）
func deleteMGStageTwins(ctx context.Context, vids []int) error {
	idx := avRepo.NewVideoIndex()
	for _, vid := range vids {
		if err := idx.Delete(ctx, vid); err != nil {
			return err
		}
		log.Logger().Info("MGStage video replaced by DMM", zap.Int("vid", vid))
	}
	return nil
}

// printMGStageDryRun dry-run 的輸出：每部一行，方便人工對照判斷重複對不對
func printMGStageDryRun(date string, s mgstageSplit) {
	for _, no := range s.Fresh {
		fmt.Printf("%s NEW  %s\n", date, no)
	}
	for _, d := range s.Dups {
		fmt.Printf("%s DUP  %-16s = DMM %s\n", date, d.No, d.DMMNo)
	}
	for _, no := range s.Unparsed {
		fmt.Printf("%s SKIP %-16s 品番解析不了，無法判斷重複\n", date, no)
	}
	for _, vid := range s.Twins {
		fmt.Printf("%s TWIN vid=%d MGStage 先建檔、DMM 也上架了，正式執行會刪掉 MGStage 那份\n", date, vid)
	}
}
