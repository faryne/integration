package av

import (
	"testing"
	"time"

	"faryne.dev/service/dmm"
)

// 配信日在明天以後才標預約中；今天或已過的照一般作品寫（沒有 fetched_at，預約同步之後不會再撈到）
func TestMarkMGStagePreOrder(t *testing.T) {
	today := time.Date(2026, 11, 27, 0, 0, 0, 0, jst)
	now := today.Add(5 * time.Hour)
	for vod, want := range map[string]bool{"2026/12/17": true, "2026/11/28": true, "2026/11/27": false, "2026/11/20": false} {
		var v dmm.DmmVideo
		v.VodDate = vod
		v = markMGStagePreOrder(v, today, now)
		if got := v.ReleaseStatus == dmm.ReleaseStatusPreOrder && v.FetchedAt != ""; got != want {
			t.Errorf("%s: pre-order = %v, want %v", vod, got, want)
		}
	}
}
