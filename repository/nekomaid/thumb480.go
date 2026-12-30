package nekomaid

import (
	"time"

	"faryne.dev/model/entity/nekomaid"
	"faryne.dev/model/enum"
	"faryne.dev/repository"
	"faryne.dev/service/client"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// Thumb480Repository 舊作品補做 480 縮圖用的查詢
type Thumb480Repository struct {
	*repository.Repository[nekomaid.ArtworkThumb480Failure]
}

func NewThumb480Repository() *Thumb480Repository {
	return &Thumb480Repository{Repository: repository.NewRepository[nekomaid.ArtworkThumb480Failure](client.GetDB(enum.DBNekomaid))}
}

// Pending 還沒有 480 縮圖的作品，新的在前，最多 limit 件；skip 回傳 true 的不算在內。
// is_deleted 只排除 1：舊站寫入的作品是 -1，Go 版抓的作品沿用 bool 的預設值存成 0，兩種都是正常顯示中的作品。
// 用 LIKE 而不是 JSON 函式：舊資料的內容若不是合法 JSON，JSON 函式會讓整個查詢失敗。
func (r *Thumb480Repository) Pending(limit int, skip func(nekomaid.ArtworkKey) bool) ([]nekomaid.ArtworkKey, error) {
	rows, err := r.GetDB().Table("artwork_main").
		Select("site, author_id, artwork_id").
		Where(`is_deleted <> 1 AND full_content NOT LIKE '%"thumb_480"%'`).
		Order("created_on DESC, artwork_id DESC").Rows()
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	keys := make([]nekomaid.ArtworkKey, 0, limit)
	for len(keys) < limit && rows.Next() {
		var key nekomaid.ArtworkKey
		if err := rows.Scan(&key.Site, &key.AuthorId, &key.ArtworkId); err != nil {
			return nil, err
		}
		if !skip(key) {
			keys = append(keys, key)
		}
	}
	return keys, rows.Err()
}

// ForbiddenKeys 生效中的禁抓；ArtworkId 空字串代表整個畫師
func (r *Thumb480Repository) ForbiddenKeys() ([]nekomaid.ArtworkKey, error) {
	var keys []nekomaid.ArtworkKey
	err := r.GetDB().Table("artwork_forbidden").Select("site, author_id, artwork_id").Where("is_deleted = 0").Scan(&keys).Error
	return keys, err
}

// ExhaustedKeys 失敗次數已達上限、不再重試的作品
func (r *Thumb480Repository) ExhaustedKeys(maxAttempts int) ([]nekomaid.ArtworkKey, error) {
	var keys []nekomaid.ArtworkKey
	err := r.GetDB().Table("artwork_thumb480_failures").Select("site, author_id, artwork_id").Where("attempts >= ?", maxAttempts).Scan(&keys).Error
	return keys, err
}

// RawContent 讀出 full_content 的原始 JSON，不經過 struct，寫回時才不會弄丟舊資料多出來的欄位
func (r *Thumb480Repository) RawContent(key nekomaid.ArtworkKey) (string, error) {
	var raw string
	err := r.artwork(key).Select("full_content").Row().Scan(&raw)
	return raw, err
}

// SaveRawContent 寫回 full_content。created_on 是列表的排序依據，明確設成原值，避免欄位帶有 ON UPDATE 時被改成現在
func (r *Thumb480Repository) SaveRawContent(key nekomaid.ArtworkKey, raw string) error {
	return r.artwork(key).UpdateColumns(map[string]any{"full_content": raw, "created_on": gorm.Expr("created_on")}).Error
}

func (r *Thumb480Repository) artwork(key nekomaid.ArtworkKey) *gorm.DB {
	return r.GetDB().Table("artwork_main").Where("site = ? AND author_id = ? AND artwork_id = ?", key.Site, key.AuthorId, key.ArtworkId)
}

// AddFailure 記一次失敗；同一件作品累加次數
func (r *Thumb480Repository) AddFailure(key nekomaid.ArtworkKey, reason string) error {
	if text := []rune(reason); len(text) > 500 {
		reason = string(text[:500])
	}
	now := time.Now()
	return r.GetDB().Clauses(clause.OnConflict{
		DoUpdates: clause.Assignments(map[string]any{"attempts": gorm.Expr("attempts + 1"), "last_error": reason, "updated_at": now}),
	}).Create(&nekomaid.ArtworkThumb480Failure{
		Site: key.Site, AuthorId: key.AuthorId, ArtworkId: key.ArtworkId,
		Attempts: 1, LastError: reason, CreatedAt: now, UpdatedAt: now,
	}).Error
}
