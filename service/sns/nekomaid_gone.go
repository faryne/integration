package sns

import (
	"net/http"

	modelSNS "faryne.dev/model/entity/sns"
	"faryne.dev/service/log"
	nekomaidService "faryne.dev/service/nekomaid"
	"go.uber.org/zap"
)

var nekomaidPageForbidden = nekomaidService.IsForbiddenPage

// isNekomaidPageGone 這一頁的作品或畫師是否已禁抓；每次都查名單，不看快取，禁抓與解除都馬上生效。
// 查詢失敗時當成沒有禁抓，不能因為資料庫暫時有問題就讓搜尋引擎移除正常的頁面
func isNekomaidPageGone(frontendPath string) bool {
	forbidden, err := nekomaidPageForbidden(frontendPath)
	if err != nil {
		log.Logger().Warn("Check forbidden nekomaid page failed", zap.String("path", frontendPath), zap.Error(err))
	}
	return err == nil && forbidden
}

// nekomaidGoneMeta 禁抓的頁面：410（已移除），不帶作品與畫師的資訊
func nekomaidGoneMeta() modelSNS.Meta {
	home := absoluteURL(frontendOrigin(), "/nekomaid")
	return modelSNS.Meta{
		Status:      http.StatusGone,
		Title:       fullTitleForSite("頁面已移除", nekomaidSiteName),
		SiteName:    nekomaidSiteName,
		Description: "這個頁面已經移除。",
		Canonical:   home,
		Image:       absoluteURL(frontendOrigin(), defaultImagePath),
		Robots:      "noindex, nofollow",
		Type:        "website",
		SiteURL:     frontendOrigin(),
		SchemaType:  "WebPage",
	}
}

// RenderNekomaidGone 給搜尋引擎：頁面已禁抓時回 410 的 HTML；ok 為 false 代表頁面正常，照原本的前端顯示
func RenderNekomaidGone(path string) (html string, ok bool, err error) {
	if !isNekomaidPageGone(normalizeFrontendPath(path)) {
		return "", false, nil
	}
	html, err = executeTemplate(nekomaidGoneMeta())
	return html, true, err
}
