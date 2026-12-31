package av

import (
	"strings"
	"time"

	"faryne.dev/model/entity/opendata/av"
	"faryne.dev/model/enum"
	"faryne.dev/repository"
	"faryne.dev/service/client"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
	"gorm.io/plugin/dbresolver"
)

// joyu.fyi 自己建的片單。跟想看／看過一樣，改完馬上要讀回來，讀取一律走 primary

// listItemOrder 片單裡的順序：前排（先放的在前）、其他依加入時間新的在前
const listItemOrder = "pinned_at IS NULL, pinned_at, created_at DESC, video_no"

type RepositoryJoyuVideoList struct {
	*repository.Repository[av.JoyuVideoList]
}

func NewJoyuVideoList() *RepositoryJoyuVideoList {
	return &RepositoryJoyuVideoList{Repository: repository.NewRepository[av.JoyuVideoList](client.GetDB(enum.DBWalolita))}
}

func (r *RepositoryJoyuVideoList) db() *gorm.DB {
	return r.GetDB().Clauses(dbresolver.Write)
}

// ListByUID 這個人建的全部片單，新建的在前
func (r *RepositoryJoyuVideoList) ListByUID(uid string) ([]av.JoyuVideoList, error) {
	var rows []av.JoyuVideoList
	err := r.db().Where("firebase_uid = ?", uid).Order("id DESC").Find(&rows).Error
	return rows, err
}

// FindOwned 只找得到自己的片單；別人的或不存在的一律是找不到
func (r *RepositoryJoyuVideoList) FindOwned(uid string, id int64) (av.JoyuVideoList, error) {
	var row av.JoyuVideoList
	err := r.db().Where("id = ? AND firebase_uid = ?", id, uid).First(&row).Error
	return row, err
}

// Create 建立片單；no 有值就順便放進去
func (r *RepositoryJoyuVideoList) Create(uid, name, no string) (int64, error) {
	now := time.Now()
	row := av.JoyuVideoList{FirebaseUID: uid, Name: name, CreatedAt: now, UpdatedAt: now}
	err := r.GetDB().Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&row).Error; err != nil || no == "" {
			return err
		}
		return tx.Create(&av.JoyuVideoListItem{ListID: row.ID, VideoNo: no, CreatedAt: now}).Error
	})
	return row.ID, err
}

func (r *RepositoryJoyuVideoList) Rename(id int64, name string) error {
	return r.GetDB().Model(&av.JoyuVideoList{}).Where("id = ?", id).
		Updates(map[string]any{"name": name, "updated_at": time.Now()}).Error
}

// Remove 刪掉片單與裡面的內容（影片的想看／看過不受影響）
func (r *RepositoryJoyuVideoList) Remove(id int64) error {
	return r.GetDB().Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("list_id = ?", id).Delete(&av.JoyuVideoListItem{}).Error; err != nil {
			return err
		}
		return tx.Where("id = ?", id).Delete(&av.JoyuVideoList{}).Error
	})
}

// CountItems 各片單有幾部（沒有內容的不會出現）
func (r *RepositoryJoyuVideoList) CountItems(ids []int64) (map[int64]int, error) {
	out := make(map[int64]int, len(ids))
	if len(ids) == 0 {
		return out, nil
	}
	var rows []struct {
		ListID int64
		N      int
	}
	err := r.db().Model(&av.JoyuVideoListItem{}).Select("list_id, COUNT(*) AS n").
		Where("list_id IN ?", ids).Group("list_id").Scan(&rows).Error
	for _, row := range rows {
		out[row.ListID] = row.N
	}
	return out, err
}

// FirstItems 每個片單的前 size 部，一次查完；MySQL 5.7 沒有 window function，用 UNION ALL。
// 合併後不保證順序，由呼叫端排
func (r *RepositoryJoyuVideoList) FirstItems(ids []int64, size int) ([]av.JoyuVideoListItem, error) {
	if len(ids) == 0 {
		return nil, nil
	}
	parts, args := make([]string, 0, len(ids)), make([]any, 0, len(ids)*2)
	for _, id := range ids {
		parts = append(parts, "(SELECT list_id, video_no, pinned_at, created_at FROM joyu_video_list_items WHERE list_id = ? ORDER BY "+listItemOrder+" LIMIT ?)")
		args = append(args, id, size)
	}
	var rows []av.JoyuVideoListItem
	err := r.db().Raw(strings.Join(parts, " UNION ALL "), args...).Scan(&rows).Error
	return rows, err
}

// Items 片單裡從 offset 開始的 size 部
func (r *RepositoryJoyuVideoList) Items(id int64, offset, size int) ([]av.JoyuVideoListItem, error) {
	var rows []av.JoyuVideoListItem
	err := r.db().Where("list_id = ?", id).Order(listItemOrder).Offset(offset).Limit(size).Find(&rows).Error
	return rows, err
}

// ListIDsOf 這部片在這個人的哪些片單裡
func (r *RepositoryJoyuVideoList) ListIDsOf(uid, no string) ([]int64, error) {
	ids := []int64{}
	err := r.db().Table("joyu_video_list_items i").Joins("JOIN joyu_video_lists l ON l.id = i.list_id").
		Where("i.video_no = ? AND l.firebase_uid = ?", no, uid).Pluck("i.list_id", &ids).Error
	return ids, err
}

// AddItem 放進片單；已經在裡面就不變（加入時間與前排都保留）
func (r *RepositoryJoyuVideoList) AddItem(id int64, no string) error {
	return r.GetDB().Clauses(clause.OnConflict{DoNothing: true}).
		Create(&av.JoyuVideoListItem{ListID: id, VideoNo: no, CreatedAt: time.Now()}).Error
}

func (r *RepositoryJoyuVideoList) RemoveItem(id int64, no string) error {
	return r.GetDB().Where("list_id = ? AND video_no = ?", id, no).Delete(&av.JoyuVideoListItem{}).Error
}

// Pin 放到前排；前排已經有 limit 部時回 false。先鎖住片單那一列，同時按好幾部也不會超過
func (r *RepositoryJoyuVideoList) Pin(id int64, no string, limit int64) (bool, error) {
	ok := false
	err := r.GetDB().Transaction(func(tx *gorm.DB) error {
		var list av.JoyuVideoList
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("id = ?", id).First(&list).Error; err != nil {
			return err
		}
		var n int64
		if err := tx.Model(&av.JoyuVideoListItem{}).
			Where("list_id = ? AND pinned_at IS NOT NULL AND video_no <> ?", id, no).Count(&n).Error; err != nil {
			return err
		}
		if n >= limit {
			return nil
		}
		ok = true
		return tx.Model(&av.JoyuVideoListItem{}).
			Where("list_id = ? AND video_no = ? AND pinned_at IS NULL", id, no).Update("pinned_at", time.Now()).Error
	})
	return ok, err
}

func (r *RepositoryJoyuVideoList) Unpin(id int64, no string) error {
	return r.GetDB().Model(&av.JoyuVideoListItem{}).Where("list_id = ? AND video_no = ?", id, no).Update("pinned_at", nil).Error
}

// MoveAll 匿名帳號升級時遇到既有帳號：片單整個換主人
func (r *RepositoryJoyuVideoList) MoveAll(from, to string) error {
	return r.GetDB().Model(&av.JoyuVideoList{}).Where("firebase_uid = ?", from).Update("firebase_uid", to).Error
}

// DeleteByUID 刪除帳號：這個人建的全部片單
func (r *RepositoryJoyuVideoList) DeleteByUID(uid string) error {
	return r.GetDB().Transaction(func(tx *gorm.DB) error {
		if err := tx.Exec(`DELETE i FROM joyu_video_list_items i JOIN joyu_video_lists l ON l.id = i.list_id
			WHERE l.firebase_uid = ?`, uid).Error; err != nil {
			return err
		}
		return tx.Where("firebase_uid = ?", uid).Delete(&av.JoyuVideoList{}).Error
	})
}
