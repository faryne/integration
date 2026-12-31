package nekomaid

import (
	"faryne.dev/model/entity/nekomaid"
	"gorm.io/gorm"
)

// SaveR18 把作品標成 R18，連同更新後的 full_content 一起寫回；created_on 明確設成原值（理由同 SaveRawContent）
func (r *Thumb480Repository) SaveR18(key nekomaid.ArtworkKey, raw string) error {
	return r.artwork(key).UpdateColumns(map[string]any{"is_r18": 1, "full_content": raw, "created_on": gorm.Expr("created_on")}).Error
}
