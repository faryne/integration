package av

import (
	"errors"
	"slices"
	"time"

	"faryne.dev/model/entity/opendata/av"
	"faryne.dev/model/enum"
	"faryne.dev/repository"
	"faryne.dev/service/client"

	"gorm.io/gorm"
	"gorm.io/plugin/dbresolver"
)

// ErrJoyuAccountDeleted 帳號已經刪除（或已經併進別的帳號），還沒過期的登入不能再寫資料
var ErrJoyuAccountDeleted = errors.New("這個帳號已經刪除，不能再新增資料")

// joyu 帳號的站內資料（暱稱、刪除狀態）；改完暱稱馬上要讀回來，讀取走 primary

type RepositoryJoyuUser struct {
	*repository.Repository[av.JoyuUser]
}

func NewJoyuUser() *RepositoryJoyuUser {
	return &RepositoryJoyuUser{Repository: repository.NewRepository[av.JoyuUser](client.GetDB(enum.DBWalolita))}
}

// FindByUIDs uid → 站內資料（沒有資料的不會出現）
func (r *RepositoryJoyuUser) FindByUIDs(uids []string) (map[string]av.JoyuUser, error) {
	out := map[string]av.JoyuUser{}
	if len(uids) == 0 {
		return out, nil
	}
	var rows []av.JoyuUser
	err := r.GetDB().Clauses(dbresolver.Write).Where("firebase_uid IN ?", uids).Find(&rows).Error
	for _, row := range rows {
		out[row.FirebaseUID] = row
	}
	return out, err
}

// SetNickname 設定暱稱（沒有資料就建立）
func (r *RepositoryJoyuUser) SetNickname(uid, nickname string) error {
	now := time.Now()
	return r.GetDB().Exec(`INSERT INTO joyu_users (firebase_uid, nickname, created_at, updated_at) VALUES (?, ?, ?, ?)
		ON DUPLICATE KEY UPDATE nickname = VALUES(nickname), updated_at = VALUES(updated_at)`, uid, nickname, now, now).Error
}

// MarkDeleted 刪帳號：暱稱清掉、標記刪除（留言保留，名字改顯示「已刪除的帳號」）
func (r *RepositoryJoyuUser) MarkDeleted(uid string) error {
	return markJoyuAccountDeleted(r.GetDB(), uid)
}

func markJoyuAccountDeleted(tx *gorm.DB, uid string) error {
	now := time.Now()
	return tx.Exec(`INSERT INTO joyu_users (firebase_uid, nickname, is_deleted, deleted_at, created_at, updated_at) VALUES (?, '', 1, ?, ?, ?)
		ON DUPLICATE KEY UPDATE nickname = '', is_deleted = 1, deleted_at = VALUES(deleted_at), updated_at = VALUES(updated_at)`, uid, now, now, now).Error
}

// lockJoyuAccounts 鎖住帳號到 transaction 結束，給「每人最多幾個」這類要先數再寫的動作排隊用；
// 沒有資料的會先建立（沒有暱稱，跟沒有資料顯示起來一樣）。依 uid 排序再鎖，兩個帳號互相合併也不會死結
func lockJoyuAccounts(tx *gorm.DB, uids ...string) error {
	now := time.Now()
	for _, uid := range slices.Sorted(slices.Values(uids)) {
		if err := tx.Exec(`INSERT INTO joyu_users (firebase_uid, nickname, created_at, updated_at) VALUES (?, '', ?, ?)
			ON DUPLICATE KEY UPDATE firebase_uid = VALUES(firebase_uid)`, uid, now, now).Error; err != nil {
			return err
		}
	}
	return nil
}

// lockActiveJoyuAccount 鎖住要寫入資料的帳號；已經刪除的是 ErrJoyuAccountDeleted
func lockActiveJoyuAccount(tx *gorm.DB, uid string) error {
	if err := lockJoyuAccounts(tx, uid); err != nil {
		return err
	}
	var user av.JoyuUser
	if err := tx.Clauses(forUpdate).Where("firebase_uid = ?", uid).First(&user).Error; err != nil {
		return err
	}
	if user.IsDeleted {
		return ErrJoyuAccountDeleted
	}
	return nil
}
