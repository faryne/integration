package av

import (
	"strings"
	"time"

	"faryne.dev/model/entity/opendata/av"
	"faryne.dev/model/enum"
	"faryne.dev/repository"
	"faryne.dev/service/client"

	"gorm.io/gorm"
	"gorm.io/plugin/dbresolver"
)

// joyu.fyi 自己建的片單。跟想看／看過一樣，改完馬上要讀回來，讀取一律走 primary。
// 寫入都在 transaction 裡先鎖再檢查，鎖的順序固定是 帳號 → 片單 → 內容，避免死結：
// 會增減片單的鎖帳號（lockJoyuAccounts），改片單內容的鎖片單那一列（changeOwned）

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

// changeOwned 鎖住自己的片單再改，改完才放開；同一個片單的加入、刪除、搬移因此一個一個來。
// 別人的或剛被刪掉的是 gorm.ErrRecordNotFound
func (r *RepositoryJoyuVideoList) changeOwned(uid string, id int64, change func(tx *gorm.DB) error) error {
	return r.GetDB().Transaction(func(tx *gorm.DB) error {
		var list av.JoyuVideoList
		if err := tx.Clauses(forUpdate).Where("id = ? AND firebase_uid = ?", id, uid).First(&list).Error; err != nil {
			return err
		}
		return change(tx)
	})
}

// Create 建立片單；no 有值就順便放進去。已經有 limit 個時 ok 是 false；刪除中或已刪除的帳號不能建
func (r *RepositoryJoyuVideoList) Create(uid, name, no string, limit int64) (id int64, ok bool, err error) {
	now := time.Now()
	row := av.JoyuVideoList{FirebaseUID: uid, Name: name, CreatedAt: now, UpdatedAt: now}
	err = r.GetDB().Transaction(func(tx *gorm.DB) error {
		if err := lockActiveJoyuAccount(tx, uid); err != nil {
			return err
		}
		var n int64
		if err := tx.Model(&av.JoyuVideoList{}).Where("firebase_uid = ?", uid).Count(&n).Error; err != nil || n >= limit {
			return err
		}
		if err := tx.Create(&row).Error; err != nil {
			return err
		}
		ok = true
		if no == "" {
			return nil
		}
		return tx.Create(&av.JoyuVideoListItem{ListID: row.ID, VideoNo: no, CreatedAt: now}).Error
	})
	return row.ID, ok, err
}

func (r *RepositoryJoyuVideoList) Rename(uid string, id int64, name string) error {
	return r.changeOwned(uid, id, func(tx *gorm.DB) error {
		return tx.Model(&av.JoyuVideoList{}).Where("id = ?", id).
			Updates(map[string]any{"name": name, "updated_at": time.Now()}).Error
	})
}

// Remove 刪掉片單與裡面的內容（影片的想看／看過不受影響）
func (r *RepositoryJoyuVideoList) Remove(uid string, id int64) error {
	return r.changeOwned(uid, id, func(tx *gorm.DB) error {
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

// AddItem 放進片單；已經在裡面就不變（加入時間與前排都保留），滿了也算成功。
// 已經有 limit 部、又不在裡面時回 false
func (r *RepositoryJoyuVideoList) AddItem(uid string, id int64, no string, limit int64) (bool, error) {
	ok := false
	err := r.changeOwned(uid, id, func(tx *gorm.DB) error {
		var has, n int64
		items := tx.Model(&av.JoyuVideoListItem{}).Where("list_id = ?", id).Session(&gorm.Session{})
		if err := items.Where("video_no = ?", no).Count(&has).Error; err != nil {
			return err
		}
		if has > 0 {
			ok = true
			return nil
		}
		if err := items.Count(&n).Error; err != nil || n >= limit {
			return err
		}
		ok = true
		return tx.Create(&av.JoyuVideoListItem{ListID: id, VideoNo: no, CreatedAt: time.Now()}).Error
	})
	return ok, err
}

func (r *RepositoryJoyuVideoList) RemoveItem(uid string, id int64, no string) error {
	return r.changeOwned(uid, id, func(tx *gorm.DB) error {
		return tx.Where("list_id = ? AND video_no = ?", id, no).Delete(&av.JoyuVideoListItem{}).Error
	})
}

// Pin 放到前排；前排已經有 limit 部時回 false
func (r *RepositoryJoyuVideoList) Pin(uid string, id int64, no string, limit int64) (bool, error) {
	ok := false
	err := r.changeOwned(uid, id, func(tx *gorm.DB) error {
		var n int64
		if err := tx.Model(&av.JoyuVideoListItem{}).
			Where("list_id = ? AND pinned_at IS NOT NULL AND video_no <> ?", id, no).Count(&n).Error; err != nil || n >= limit {
			return err
		}
		ok = true
		return tx.Model(&av.JoyuVideoListItem{}).
			Where("list_id = ? AND video_no = ? AND pinned_at IS NULL", id, no).Update("pinned_at", time.Now()).Error
	})
	return ok, err
}

func (r *RepositoryJoyuVideoList) Unpin(uid string, id int64, no string) error {
	return r.changeOwned(uid, id, func(tx *gorm.DB) error {
		return tx.Model(&av.JoyuVideoListItem{}).Where("list_id = ? AND video_no = ?", id, no).Update("pinned_at", nil).Error
	})
}

// MoveAll 匿名帳號升級時遇到既有帳號：片單整個換主人。
// 合併後超過數量上限也全部保留，不丟使用者的資料；要刪到上限以下才能再建新的。
// from 搬完就標成已刪除，還在路上的請求不能再用它建片單；重送合併是安全的
func (r *RepositoryJoyuVideoList) MoveAll(from, to string) error {
	return r.GetDB().Transaction(func(tx *gorm.DB) error {
		if err := lockJoyuAccounts(tx, from, to); err != nil {
			return err
		}
		if err := lockActiveJoyuAccount(tx, to); err != nil {
			return err
		}
		if err := tx.Model(&av.JoyuVideoList{}).Where("firebase_uid = ?", from).Update("firebase_uid", to).Error; err != nil {
			return err
		}
		return markJoyuAccountDeleted(tx, from)
	})
}

// DeleteByUID 刪除帳號：這個人建的全部片單
func (r *RepositoryJoyuVideoList) DeleteByUID(uid string) error {
	return r.GetDB().Transaction(func(tx *gorm.DB) error {
		if err := lockJoyuAccounts(tx, uid); err != nil {
			return err
		}
		// 先鎖住片單，正在放片的要等這裡刪完，才不會留下沒有片單的內容
		var ids []int64
		if err := tx.Model(&av.JoyuVideoList{}).Clauses(forUpdate).Where("firebase_uid = ?", uid).
			Order("id").Pluck("id", &ids).Error; err != nil || len(ids) == 0 {
			return err
		}
		if err := tx.Where("list_id IN ?", ids).Delete(&av.JoyuVideoListItem{}).Error; err != nil {
			return err
		}
		return tx.Where("id IN ?", ids).Delete(&av.JoyuVideoList{}).Error
	})
}
