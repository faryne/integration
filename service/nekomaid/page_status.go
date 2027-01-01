package nekomaid

import (
	"context"
	"fmt"
	"net/http"
	"regexp"
	"strings"

	"faryne.dev/model/entity/nekomaid"
	"faryne.dev/model/enum"
	nekomaidRepo "faryne.dev/repository/nekomaid"
	"faryne.dev/service/search"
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

// PageStatus 這個網址給爬蟲的 HTTP 狀態碼：禁抓的作品或畫師 410（已移除），站上沒有的 404，
// 其他（包含不是作品頁、畫師頁的網址）200。每次都查，不看快取，禁抓與解除都馬上生效
func PageStatus(ctx context.Context, path string) (int, error) {
	site, authorID, artworkID, ok := parsePagePath(path)
	if !ok {
		return http.StatusOK, nil
	}
	forbidden, err := nekomaidRepo.NewForbiddenRepository().IsForbidden(enum.NekomaidSite(site), authorID, artworkID)
	if err != nil {
		return 0, fmt.Errorf("check forbidden nekomaid page: %w", err)
	}
	if forbidden {
		return http.StatusGone, nil
	}
	var result pageExistsResult
	if err := search.Raw(ctx, "nekomaid", pageExistsQuery(site, authorID, artworkID), &result); err != nil {
		return 0, fmt.Errorf("find nekomaid page: %w", err)
	}
	return result.status()
}

type pageExistsResult struct {
	TimedOut bool `json:"timed_out"`
	Shards   struct {
		Failed int `json:"failed"`
	} `json:"_shards"`
	Hits struct {
		Hits []struct{} `json:"hits"`
	} `json:"hits"`
}

// status 有找到就是 200。ES 逾時或部分 shard 失敗時仍會回 HTTP 200，只是結果不完整；
// 這時沒找到不代表不存在，要當成查詢失敗，不能回 404
func (r pageExistsResult) status() (int, error) {
	if len(r.Hits.Hits) > 0 {
		return http.StatusOK, nil
	}
	if r.TimedOut || r.Shards.Failed > 0 {
		return 0, fmt.Errorf("find nekomaid page: incomplete result (timed_out=%t, failed shards=%d)", r.TimedOut, r.Shards.Failed)
	}
	return http.StatusNotFound, nil
}

// pageExistsQuery 作品頁看這件作品在不在，畫師頁看有沒有任何作品；條件跟作品 API、畫師列表一致
func pageExistsQuery(site, authorID, artworkID string) map[string]any {
	query := takedownQuery(nekomaid.ArtworkForbidden{Site: enum.NekomaidSite(site), AuthorId: authorID})
	if artworkID != "" {
		query = map[string]any{"ids": map[string]any{"values": []string{strings.Join([]string{site, authorID, artworkID}, "-")}}}
	}
	return map[string]any{"query": query, "size": 1, "_source": false}
}
