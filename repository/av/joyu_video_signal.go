package av

import (
	"strings"
	"time"

	"faryne.dev/model/entity/opendata/av"
	"faryne.dev/model/enum"
	"faryne.dev/repository"
	"faryne.dev/service/client"

	"gorm.io/plugin/dbresolver"
)

// joyu 行為紀錄（跳過、點開、播放），給口味推薦用

type RepositoryJoyuVideoSignal struct {
	*repository.Repository[av.JoyuVideoSignal]
}

func NewJoyuVideoSignal() *RepositoryJoyuVideoSignal {
	return &RepositoryJoyuVideoSignal{Repository: repository.NewRepository[av.JoyuVideoSignal](client.GetDB(enum.DBWalolita))}
}

// ListByUID 這個人最近的行為紀錄，新的在前。走 primary：剛滑完馬上發下一輪，不能讀到舊的
func (r *RepositoryJoyuVideoSignal) ListByUID(uid string, limit int) ([]av.JoyuVideoSignal, error) {
	var rows []av.JoyuVideoSignal
	err := r.GetDB().Clauses(dbresolver.Write).Where("firebase_uid = ?", uid).Order("updated_at DESC").Limit(limit).Find(&rows).Error
	return rows, err
}

// Add 一句寫入整批；已經有的次數加一、更新時間
func (r *RepositoryJoyuVideoSignal) Add(uid string, items []av.JoyuVideoSignalItem) error {
	if len(items) == 0 {
		return nil
	}
	now := time.Now()
	args := make([]any, 0, len(items)*5)
	for _, item := range items {
		args = append(args, uid, item.No, item.Action, now, now)
	}
	rows := strings.TrimSuffix(strings.Repeat("(?, ?, ?, 1, ?, ?),", len(items)), ",")
	return r.GetDB().Exec(`INSERT INTO joyu_video_signals (firebase_uid, video_no, action, hits, created_at, updated_at)
		VALUES `+rows+`
		ON DUPLICATE KEY UPDATE hits = hits + 1, updated_at = VALUES(updated_at)`, args...).Error
}

func (r *RepositoryJoyuVideoSignal) Remove(uid, no, action string) error {
	return r.GetDB().Where("firebase_uid = ? AND video_no = ? AND action = ?", uid, no, action).Delete(&av.JoyuVideoSignal{}).Error
}

// MoveAll 匿名帳號升級時遇到既有帳號：to 已經有的以 to 為準，其餘搬過去，搬完刪掉 from 的
func (r *RepositoryJoyuVideoSignal) MoveAll(from, to string) error {
	if err := r.GetDB().Exec(`INSERT IGNORE INTO joyu_video_signals (firebase_uid, video_no, action, hits, created_at, updated_at)
		SELECT ?, video_no, action, hits, created_at, updated_at FROM joyu_video_signals WHERE firebase_uid = ?`, to, from).Error; err != nil {
		return err
	}
	return r.DeleteByUID(from)
}

// DeleteByUID 清除紀錄、刪除帳號：這個人的全部行為紀錄
func (r *RepositoryJoyuVideoSignal) DeleteByUID(uid string) error {
	return r.GetDB().Where("firebase_uid = ?", uid).Delete(&av.JoyuVideoSignal{}).Error
}

// DeleteBefore 刪掉 before 之後就沒再發生過的，一次最多 limit 列；回傳刪了幾列
func (r *RepositoryJoyuVideoSignal) DeleteBefore(before time.Time, limit int) (int64, error) {
	res := r.GetDB().Exec("DELETE FROM joyu_video_signals WHERE updated_at < ? LIMIT ?", before, limit)
	return res.RowsAffected, res.Error
}
