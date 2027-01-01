package sns

import (
	"context"
	"net/http"
	"time"

	modelSNS "faryne.dev/model/entity/sns"
	"faryne.dev/service/log"
	nekomaidService "faryne.dev/service/nekomaid"
	"go.uber.org/zap"
)

var nekomaidPageStatus = nekomaidService.PageStatus

// RenderNekomaidMissing 給爬蟲：作品或畫師已禁抓時回 410，站上沒有時回 404，都不帶作品與畫師的資訊。
// status 是 200 時沒有 html，代表頁面正常。查詢失敗也當成正常，不能因為資料庫暫時有問題就讓搜尋引擎移除頁面
func RenderNekomaidMissing(path string) (html string, status int, err error) {
	frontendPath := normalizeFrontendPath(path)
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	status, err = nekomaidPageStatus(ctx, frontendPath)
	if err != nil {
		log.Logger().Warn("Check nekomaid page status failed", zap.String("path", frontendPath), zap.Error(err))
		return "", http.StatusOK, nil
	}
	if status == http.StatusOK {
		return "", status, nil
	}
	html, err = executeTemplate(nekomaidMissingMeta(status))
	return html, status, err
}

func nekomaidMissingMeta(status int) modelSNS.Meta {
	title, description := "找不到頁面", "這個頁面不存在。"
	if status == http.StatusGone {
		title, description = "頁面已移除", "這個頁面已經移除。"
	}
	return modelSNS.Meta{
		Status:      status,
		Title:       fullTitleForSite(title, nekomaidSiteName),
		SiteName:    nekomaidSiteName,
		Description: description,
		Canonical:   absoluteURL(frontendOrigin(), "/nekomaid"),
		Image:       absoluteURL(frontendOrigin(), defaultImagePath),
		Robots:      "noindex, nofollow",
		Type:        "website",
		SiteURL:     frontendOrigin(),
		SchemaType:  "WebPage",
	}
}
