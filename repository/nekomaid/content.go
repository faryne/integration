package nekomaid

import (
	"errors"

	"faryne.dev/model/entity/nekomaid"
	"gorm.io/gorm"
	"gorm.io/plugin/dbresolver"
)

// contentUpdateAttempts full_content 被別人搶先改掉時，最多重讀重試幾次
const contentUpdateAttempts = 5

// ErrContentConflict 重試多次後 full_content 仍一直被其他作業改掉；重跑即可
var ErrContentConflict = errors.New("full_content was changed concurrently")

// RawContent 讀出 full_content 的原始 JSON，不經過 struct，寫回時才不會弄丟舊資料多出來的欄位
func (r *Thumb480Repository) RawContent(key nekomaid.ArtworkKey) (string, error) {
	raw, _, err := r.contentWithHash(key)
	return raw, err
}

// UpdateContent 以 mutate 改寫 full_content；縮圖補做與分級修正都要走這裡，才不會用舊內容蓋掉對方剛寫的欄位。
// 作品不存在時回傳 sql.ErrNoRows。mutate 可能因重試被呼叫多次，只能改自己負責的欄位。
func (r *Thumb480Repository) UpdateContent(key nekomaid.ArtworkKey, mutate func(raw string) (string, error)) error {
	return r.updateContent(key, nil, mutate)
}

// UpdateContentAsR18 同 UpdateContent，並在同一個 UPDATE 把 is_r18 設成 1
func (r *Thumb480Repository) UpdateContentAsR18(key nekomaid.ArtworkKey, mutate func(raw string) (string, error)) error {
	return r.updateContent(key, map[string]any{"is_r18": 1}, mutate)
}

// updateContent 讀取後若內容沒有被改過才寫入，否則重讀重試。用單一 UPDATE 的條件判斷而不是鎖列：
// artwork_main 是舊站的表，不能假設引擎支援列鎖；比 MD5 則不受欄位型別（text／json）與 collation 影響。
func (r *Thumb480Repository) updateContent(key nekomaid.ArtworkKey, columns map[string]any, mutate func(string) (string, error)) error {
	raw, hash, err := r.contentWithHash(key)
	if err != nil {
		return err
	}
	for range contentUpdateAttempts {
		updated, err := mutate(raw)
		if err != nil {
			return err
		}
		// created_on 是列表的排序依據，明確設成原值，避免欄位帶有 ON UPDATE 時被改成現在
		values := map[string]any{"full_content": updated, "created_on": gorm.Expr("created_on")}
		for column, value := range columns {
			values[column] = value
		}
		result := r.artwork(key).Where("MD5(full_content) = ?", hash).UpdateColumns(values)
		if result.Error != nil || result.RowsAffected > 0 {
			return result.Error
		}
		previous := hash
		if raw, hash, err = r.contentWithHash(key); err != nil {
			return err
		}
		if hash == previous {
			return nil // 內容沒被改過：寫入的值跟原本相同，MySQL 才回報 0 列
		}
	}
	return ErrContentConflict
}

// contentWithHash 一律讀主庫，唯讀複本可能還沒同步到最新內容
func (r *Thumb480Repository) contentWithHash(key nekomaid.ArtworkKey) (raw, hash string, err error) {
	err = r.artwork(key).Clauses(dbresolver.Write).Select("full_content, MD5(full_content)").Row().Scan(&raw, &hash)
	return raw, hash, err
}
