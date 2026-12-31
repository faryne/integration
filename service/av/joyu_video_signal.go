package av

import (
	"errors"
	"slices"
	"strconv"
	"time"

	avEntity "faryne.dev/model/entity/opendata/av"
	avRepo "faryne.dev/repository/av"
	"faryne.dev/service/log"
)

// joyu 行為紀錄：跳過、點開、播放，給找配菜的口味推薦用。規格見 https://github.com/faryne/integration/issues/31

const (
	// joyuSignalBatchLimit 一次最多送幾筆（前端攢 10 筆就送，斷網時會多一些）
	joyuSignalBatchLimit = 50
	// joyuSignalKeepDays 幾天沒再發生就刪掉
	joyuSignalKeepDays = 180
	// joyuSignalPurgeSize 排程一句 DELETE 最多刪幾列，避免鎖太久
	joyuSignalPurgeSize = 5000
)

var ErrSignalInvalid = errors.New("行為紀錄的內容不正確")

var videoSignalActions = []string{avEntity.VideoSignalSkip, avEntity.VideoSignalOpen, avEntity.VideoSignalPlay}

// normalizeSignals 番號轉小寫、去掉重複；有任何一筆不對、空的或超過上限就整批退回
func normalizeSignals(items []avEntity.JoyuVideoSignalItem) ([]avEntity.JoyuVideoSignalItem, error) {
	if len(items) == 0 || len(items) > joyuSignalBatchLimit {
		return nil, ErrSignalInvalid
	}
	out := make([]avEntity.JoyuVideoSignalItem, 0, len(items))
	for _, item := range items {
		item.No = normalizeVideoNo(item.No)
		if item.No == "" || !slices.Contains(videoSignalActions, item.Action) {
			return nil, ErrSignalInvalid
		}
		if !slices.Contains(out, item) {
			out = append(out, item)
		}
	}
	return out, nil
}

func AddJoyuSignals(uid string, req avEntity.JoyuVideoSignalRequest) error {
	items, err := normalizeSignals(req.Signals)
	if err != nil {
		return err
	}
	return avRepo.NewJoyuVideoSignal().Add(uid, items)
}

// RemoveJoyuSkip 找配菜按「復原」：當作沒跳過
func RemoveJoyuSkip(uid, no string) error {
	if no = normalizeVideoNo(no); no == "" {
		return ErrSignalInvalid
	}
	return avRepo.NewJoyuVideoSignal().Remove(uid, no, avEntity.VideoSignalSkip)
}

// ClearJoyuSignals 清除全部行為紀錄；片單與追蹤不動
func ClearJoyuSignals(uid string) error {
	return avRepo.NewJoyuVideoSignal().DeleteByUID(uid)
}

// RunSignalPurgeCron 每天刪掉太久沒再發生的行為紀錄
func RunSignalPurgeCron() {
	before := time.Now().AddDate(0, 0, -joyuSignalKeepDays)
	repo := avRepo.NewJoyuVideoSignal()
	var total int64
	for {
		n, err := repo.DeleteBefore(before, joyuSignalPurgeSize)
		if err != nil {
			log.Logger().Error("joyu signal purge failed: " + err.Error())
			return
		}
		total += n
		if n < joyuSignalPurgeSize {
			break
		}
	}
	log.Logger().Info("joyu signals purged: " + strconv.FormatInt(total, 10))
}
