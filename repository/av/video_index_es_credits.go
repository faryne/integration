package av

import (
	"context"

	"faryne.dev/model/entity/opendata/av"
	esdsl "faryne.dev/service/search"
)

// CreditedVideos 帶 actress_ids 的影片（vid、vod_date、actresses、actress_ids），依 vid 由小到大、從 after 之後取 size 部。
// vid 是數字且每部唯一，游標直接用最後一部的 vid；第一批 after 傳 0
func (videoIndexES) CreditedVideos(_ context.Context, after, size int) ([]av.RawVideo, int, error) {
	q := map[string]any{
		"size":    size,
		"_source": []string{"vid", "vod_date", "actresses", "actress_ids"},
		"sort":    []any{map[string]any{"vid": "asc"}},
		"query":   map[string]any{"bool": map[string]any{"filter": map[string]any{"exists": map[string]any{"field": "actress_ids"}}}},
	}
	if after > 0 {
		q["search_after"] = []int{after}
	}
	r, _, err := esdsl.Search[av.RawVideo, av.RawVideo](videoIndexName(), q)
	if err != nil {
		return nil, 0, err
	}
	out, next := make([]av.RawVideo, 0, len(r.Hits.Hits)), after
	for _, h := range r.Hits.Hits {
		out = append(out, h.Source)
		next = h.Source.Vid
	}
	return out, next, nil
}
