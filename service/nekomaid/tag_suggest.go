package nekomaid

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"time"
	"unicode"

	"faryne.dev/model/entity/nekomaid"
	"faryne.dev/model/enum"
	"faryne.dev/service/client"
	"faryne.dev/service/search"
)

const (
	tagSuggestSize        = 10
	tagSuggestMaxQueryLen = 30
	tagSuggestCacheKey    = "nekomaid:tag-suggest:%s:%s"
	tagSuggestCacheTTL    = time.Hour
)

// SuggestTags 搜尋標籤的 autocomplete：包含輸入字（不分大小寫）的標籤，依作品數排序取前 10 個，結果快取 1 小時。
// rating 跟搜尋的分級相同；只看全年齡時，R18 作品才有的標籤不會出現
func SuggestTags(ctx context.Context, q, rating string) ([]nekomaid.TagOption, error) {
	runes := []rune(strings.ToLower(strings.TrimSpace(q)))
	if len(runes) == 0 {
		return []nekomaid.TagOption{}, nil
	}
	q = string(runes[:min(len(runes), tagSuggestMaxQueryLen)])

	r := client.GetRedis(enum.RedisDefault)
	cacheKey := fmt.Sprintf(tagSuggestCacheKey, rating, q)
	if r != nil {
		var cached []nekomaid.TagOption
		if raw, err := r.Get(cacheKey).Bytes(); err == nil && json.Unmarshal(raw, &cached) == nil {
			return cached, nil
		}
	}

	var res struct {
		Aggregations struct {
			Tags struct {
				Buckets []struct {
					Key      string `json:"key"`
					DocCount int64  `json:"doc_count"`
				} `json:"buckets"`
			} `json:"tags"`
		} `json:"aggregations"`
	}
	if err := search.Raw(ctx, "nekomaid", tagSuggestQuery(q, rating), &res); err != nil {
		return nil, err
	}
	options := make([]nekomaid.TagOption, 0, len(res.Aggregations.Tags.Buckets))
	for _, bucket := range res.Aggregations.Tags.Buckets {
		options = append(options, nekomaid.TagOption{Value: bucket.Key, Count: bucket.DocCount})
	}
	if r != nil {
		if raw, err := json.Marshal(options); err == nil {
			r.Set(cacheKey, raw, tagSuggestCacheTTL)
		}
	}
	return options, nil
}

// tagSuggestQuery 先縮小到有這個字的作品，再統計標籤；include 要再過濾一次，因為同一件作品的其他標籤不一定包含這個字
func tagSuggestQuery(q, rating string) map[string]any {
	const field = "tags.keyword"
	pattern := containsPattern(q)
	filter := []map[string]any{{"regexp": map[string]any{field: map[string]any{"value": pattern}}}}
	if r18, ok := ratingR18[rating]; ok {
		filter = append(filter, map[string]any{"term": map[string]any{"r18": r18}})
	}
	return map[string]any{
		"size":  0,
		"query": map[string]any{"bool": map[string]any{"filter": filter}},
		"aggs": map[string]any{"tags": map[string]any{
			"terms": map[string]any{"field": field, "size": tagSuggestSize, "include": pattern},
		}},
	}
}

// containsPattern 包含 q 的 ES regexp，不分大小寫
func containsPattern(q string) string {
	return ".*" + caseInsensitivePattern(q) + ".*"
}

// caseInsensitivePattern 跟 q 相等的 ES regexp。terms 的 include 沒有不分大小寫的選項，所以字母展開成 [aA]
func caseInsensitivePattern(q string) string {
	var b strings.Builder
	for _, c := range q {
		if lower, upper := unicode.ToLower(c), unicode.ToUpper(c); lower != upper {
			fmt.Fprintf(&b, "[%c%c]", lower, upper)
		} else {
			b.WriteString(search.RegexpEscaper.Replace(string(c)))
		}
	}
	return b.String()
}
