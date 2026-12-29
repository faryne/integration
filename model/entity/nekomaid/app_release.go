package nekomaid

import "time"

// AppRelease Android 版的最新正式版本，給 App 檢查更新與網站下載頁使用
type AppRelease struct {
	Version     string    `json:"version"`
	Notes       string    `json:"notes"`
	DownloadURL string    `json:"download_url"`
	Size        int64     `json:"size"`
	SHA256      string    `json:"sha256"`
	PublishedAt time.Time `json:"published_at"`
}
