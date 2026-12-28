package nekomaid

import (
	"time"

	"faryne.dev/model/enum"
)

// ArtworkKey 指定一件作品；禁抓比對時 ArtworkId 空字串代表整個畫師
type ArtworkKey struct {
	Site      enum.NekomaidSite
	AuthorId  string
	ArtworkId string
}

// ArtworkThumb480Failure 補做 480 縮圖失敗的作品（原圖遺失、檔案壞掉等）
type ArtworkThumb480Failure struct {
	Id        uint64 `gorm:"primaryKey"`
	Site      enum.NekomaidSite
	AuthorId  string
	ArtworkId string
	Attempts  int
	LastError string
	CreatedAt time.Time
	UpdatedAt time.Time
}

func (ArtworkThumb480Failure) TableName() string {
	return "artwork_thumb480_failures"
}
