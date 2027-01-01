package nekomaid

import (
	"regexp"
	"strings"

	"faryne.dev/model/enum"
	nekomaidRepo "faryne.dev/repository/nekomaid"
)

// 作品頁與畫師頁的網址路徑；faryne.dev 上多一段 /nekomaid
var artworkPagePattern = regexp.MustCompile(`^(?:/nekomaid)?/(pixiv|nico|tinami)/([^/]+)(?:/([^/]+))?/?$`)

// parsePagePath 從網址路徑取出來源站、畫師與作品 ID；畫師頁的作品 ID 是空字串
func parsePagePath(path string) (site, authorID, artworkID string, ok bool) {
	matches := artworkPagePattern.FindStringSubmatch(path)
	if matches == nil {
		return "", "", "", false
	}
	return matches[1], matches[2], storedArtworkID(matches[1], matches[3]), true
}

// storedArtworkID 資料庫裡的作品 ID；TINAMI 的有 ti 前綴，網址上沒有
func storedArtworkID(site, artworkID string) string {
	if site == "tinami" && artworkID != "" && !strings.HasPrefix(artworkID, "ti") {
		return "ti" + artworkID
	}
	return artworkID
}

// IsForbiddenPage 這個網址是不是禁抓的作品頁或畫師頁；其他頁面一律不是
func IsForbiddenPage(path string) (bool, error) {
	site, authorID, artworkID, ok := parsePagePath(path)
	if !ok {
		return false, nil
	}
	return nekomaidRepo.NewForbiddenRepository().IsForbidden(enum.NekomaidSite(site), authorID, artworkID)
}
