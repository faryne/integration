package nekomaid

import (
	"encoding/json"
	"fmt"
	"net/url"
	"strconv"
	"strings"

	"faryne.dev/model/entity/nekomaid"
	nekomaidRepo "faryne.dev/repository/nekomaid"
)

// fillPhotoSizes 從 MySQL 的 full_content 補上每張圖的檔案大小；ES 沒有這個欄位，這樣就不必重建整個索引
func fillPhotoSizes(key nekomaid.ArtworkKey, photos []nekomaid.ArtworkSearchPhoto) error {
	raw, err := nekomaidRepo.NewThumb480Repository().RawContent(key)
	if err != nil {
		return fmt.Errorf("load full_content: %w", err)
	}
	sizes, err := parsePhotoSizes(raw)
	if err != nil {
		return err
	}
	for i := range photos {
		photos[i].Size = sizes[photoPath(photos[i].Url)]
	}
	return nil
}

// parsePhotoSizes 取出每張圖的檔案大小，以網址路徑為 key。
// 只解析用得到的欄位，且數字可能存成字串：舊資料的型別不一定符合 ArtworkMainFullContent
func parsePhotoSizes(raw string) (map[string]int64, error) {
	var content struct {
		Photos []struct {
			Url  string          `json:"url"`
			Size json.RawMessage `json:"size"`
		} `json:"photos"`
	}
	if err := json.Unmarshal([]byte(raw), &content); err != nil {
		return nil, fmt.Errorf("parse full_content: %w", err)
	}
	sizes := make(map[string]int64, len(content.Photos))
	for _, photo := range content.Photos {
		size, err := strconv.ParseInt(strings.Trim(string(photo.Size), `"`), 10, 64)
		if key := photoPath(photo.Url); err == nil && size > 0 && key != "" {
			sizes[key] = size
		}
	}
	return sizes, nil
}

// photoPath 網址的路徑；同一張圖在 MySQL 與 ES 的網域、http／https 可能不同，路徑才是固定的
func photoPath(rawURL string) string {
	parsed, err := url.Parse(rawURL)
	if err != nil {
		return ""
	}
	return parsed.Path
}
