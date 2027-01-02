package nekomaid

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"

	"faryne.dev/model/entity/nekomaid"
	"faryne.dev/model/enum"
	nekomaidRepo "faryne.dev/repository/nekomaid"
	"faryne.dev/service/search"
)

// sitemapBatchSize 每次向 ES 取的件數；10,000 是 ES 單次查詢的上限
const sitemapBatchSize = 10000

// SitemapArtworks 站上所有看得到的作品，新的在前，不含禁抓與不提供給搜尋引擎的
func SitemapArtworks(ctx context.Context) ([]nekomaid.ArtworkKey, error) {
	forbidden, err := nekomaidRepo.NewThumb480Repository().ForbiddenKeys()
	if err != nil {
		return nil, fmt.Errorf("load forbidden artworks: %w", err)
	}
	return collectSitemapArtworks(artworkKeySkipper(forbidden, nil), func(after json.RawMessage) (*sitemapResult, error) {
		var result sitemapResult
		err := search.Raw(ctx, "nekomaid", sitemapQuery(after), &result)
		return &result, err
	})
}

type sitemapResult struct {
	TimedOut bool `json:"timed_out"`
	Shards   struct {
		Failed int `json:"failed"`
	} `json:"_shards"`
	Hits struct {
		Hits []sitemapHit `json:"hits"`
	} `json:"hits"`
}

type sitemapHit struct {
	ID     string          `json:"_id"`
	Sort   json.RawMessage `json:"sort"`
	Source struct {
		R18   bool     `json:"r18"`
		Title string   `json:"title"`
		Tags  []string `json:"tags"`
	} `json:"_source"`
}

// sitemapQuery 網址從文件 ID 取得，內容只取判斷要不要列出的欄位；after 是上一批最後一件的排序值
func sitemapQuery(after json.RawMessage) map[string]any {
	query := map[string]any{"size": sitemapBatchSize, "sort": nekomaidDefaultSort(), "_source": []string{"r18", "title", "tags"}}
	if after != nil {
		query["search_after"] = after
	}
	return query
}

// collectSitemapArtworks 一批一批取到沒有為止。結果不完整時整份作廢，不能產生缺作品的 sitemap
func collectSitemapArtworks(skip func(nekomaid.ArtworkKey) bool, fetch func(after json.RawMessage) (*sitemapResult, error)) ([]nekomaid.ArtworkKey, error) {
	var keys []nekomaid.ArtworkKey
	var after json.RawMessage
	for {
		result, err := fetch(after)
		if err != nil {
			return nil, fmt.Errorf("list nekomaid artworks: %w", err)
		}
		if result.TimedOut || result.Shards.Failed > 0 {
			return nil, fmt.Errorf("list nekomaid artworks: incomplete result (timed_out=%t, failed shards=%d)", result.TimedOut, result.Shards.Failed)
		}
		hits := result.Hits.Hits
		for _, hit := range hits {
			if key, ok := parseDocumentID(hit.ID); ok && !skip(key) && !IsUnlisted(hit.Source.R18, hit.Source.Title, hit.Source.Tags) {
				keys = append(keys, key)
			}
		}
		if len(hits) < sitemapBatchSize {
			return keys, nil
		}
		after = hits[len(hits)-1].Sort
	}
}

// parseDocumentID ES 的文件 ID 是「來源站-畫師-作品」
func parseDocumentID(id string) (nekomaid.ArtworkKey, bool) {
	parts := strings.Split(id, "-")
	if len(parts) != 3 || parts[1] == "" || parts[2] == "" {
		return nekomaid.ArtworkKey{}, false
	}
	switch parts[0] {
	case "pixiv", "nico", "tinami":
		return nekomaid.ArtworkKey{Site: enum.NekomaidSite(parts[0]), AuthorId: parts[1], ArtworkId: parts[2]}, true
	}
	return nekomaid.ArtworkKey{}, false
}

// PagePath 作品頁的路徑；沒有作品 ID 時是畫師頁
func PagePath(key nekomaid.ArtworkKey) string {
	path := "/" + string(key.Site) + "/" + key.AuthorId
	if key.ArtworkId == "" {
		return path
	}
	return path + "/" + urlArtworkID(key.Site, key.ArtworkId)
}
