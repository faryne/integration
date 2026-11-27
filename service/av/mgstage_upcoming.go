package av

import (
	"context"
	"fmt"
	"strings"
	"time"

	avEntity "faryne.dev/model/entity/opendata/av"
	avRepo "faryne.dev/repository/av"
	"faryne.dev/service/dmm"
	"faryne.dev/service/mgstage"
)

// MGStage 即將發售：抓 range=reservation 清單（2026-11 只有 Prestige 的幾部），跟 DMM 預約一樣帶 release_status=PRE_ORDER＋fetched_at
// 寫進同一個影片索引，/upcoming 不分來源直接顯示。規格見 DevelopDocuments/opendata/MGStage資料源_2026-11-27.md P4
//   - DMM 也有的（含 DMM 的預約）不寫；先建檔的 MGStage 預約後來 DMM 也上了，刪掉 MGStage 那份（跟每日同步同一套判斷）
//   - 清單上新出現的、抓過超過 needUpcomingRefetch 期限的抓商品頁；排程寫過、這次清單上沒有的重抓確認，確定查無才刪
//   - 配信後由每日 MGStage 同步重抓、覆寫同一筆（MGStage 自己的文件不算重複），release_status／fetched_at 跟著消失

// mgstageUpcomingMaxPages 預約作品目前一頁都不滿，上限只是防分頁異常時無窮迴圈
const mgstageUpcomingMaxPages = 10

// SyncMGStageUpcoming 同步 MGStage 預約清單；排程接在 DMM 預約同步之後跑
func SyncMGStageUpcoming(ctx context.Context) (UpcomingSyncResult, error) {
	var result UpcomingSyncResult
	if !videoWritesAllowed() {
		return result, ErrVideoWritesDisabled
	}
	idx := avRepo.NewVideoIndex()
	existing, err := preOrdersBySource(ctx, idx, avEntity.VideoSourceMGStage)
	if err != nil {
		return result, err
	}
	var nos []string
	for page := 1; page <= mgstageUpcomingMaxPages; page++ {
		ids, err := mgstage.SearchReservation(page)
		if err != nil {
			return result, fmt.Errorf("list page %d: %w", page, err)
		}
		nos = append(nos, ids...)
		if len(ids) < mgstage.SearchPageSize {
			break
		}
	}
	result.Listed = len(nos)

	split, err := splitDMMDuplicates(ctx, nos)
	if err != nil {
		return result, fmt.Errorf("check duplicates: %w", err)
	}
	if err := deleteMGStageTwins(ctx, split.Twins); err != nil {
		return result, fmt.Errorf("delete twins: %w", err)
	}
	result.Deleted += len(split.Twins)
	result.Failed += len(split.Unparsed)
	// 清單上有的不走取消確認：DMM 已有的、品番解析不了的直接排除
	for _, d := range split.Dups {
		delete(existing, strings.ToLower(d.No))
	}
	for _, no := range split.Unparsed {
		delete(existing, strings.ToLower(no))
	}

	now := time.Now().In(jst)
	today := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, jst)
	var toFetch []string
	for _, no := range split.Fresh {
		key := strings.ToLower(no)
		if doc, ok := existing[key]; ok {
			delete(existing, key)
			if vod, err := time.ParseInLocation("2006/01/02", doc.VodDate, jst); err == nil && !needUpcomingRefetch(doc, vod, now) {
				result.Kept++
				continue
			}
		}
		toFetch = append(toFetch, no)
	}
	// 剩下的是排程寫過、這次清單上沒有的（取消、改期、已配信）：重抓確認。配信日是今天的交給每日同步。
	// 清單一部都沒有時可能是 MGStage 改版，不做確認，避免把預約作品全部誤刪
	if len(nos) > 0 {
		for no, doc := range existing {
			if vod, err := time.ParseInLocation("2006/01/02", doc.VodDate, jst); err == nil && vod.Equal(today) {
				continue
			}
			toFetch = append(toFetch, strings.ToUpper(no))
		}
	}

	products, failed, notFound := mgstage.FetchProducts(toFetch)
	result.Failed += len(failed)
	for _, no := range notFound {
		doc, ok := existing[strings.ToLower(no)]
		if !ok {
			result.Failed++
			continue
		}
		if err := idx.Delete(ctx, doc.Vid); err != nil {
			return result, fmt.Errorf("delete %s: %w", no, err)
		}
		result.Deleted++
	}
	videos, err := mgstageVideos(ctx, products)
	if err != nil {
		return result, fmt.Errorf("convert: %w", err)
	}
	valid := make([]dmm.DmmVideo, 0, len(videos))
	for _, v := range videos {
		// 沒有配信日的不寫，避免出現 0001/01/01（跟 DMM 一致）
		if v.VodDate == "" {
			result.Failed++
			continue
		}
		valid = append(valid, markMGStagePreOrder(v, today, now))
	}
	n, err := persistVideos(ctx, avRepo.NewDMMVideo(), valid, false)
	result.Fetched += n
	if err != nil {
		return result, fmt.Errorf("persist: %w", err)
	}
	return result, nil
}

// markMGStagePreOrder 配信日在明天以後才標預約中並記抓取時間；已配信的（改期提前、重抓時已過配信日）照一般作品寫，
// 沒有 fetched_at 就不會再被預約同步撈到，之後交給每日同步
func markMGStagePreOrder(v dmm.DmmVideo, today, now time.Time) dmm.DmmVideo {
	if vod, err := time.ParseInLocation("2006/01/02", v.VodDate, jst); err == nil && vod.After(today) {
		v.ReleaseStatus, v.FetchedAt = dmm.ReleaseStatusPreOrder, now.Format(time.RFC3339)
	}
	return v
}
