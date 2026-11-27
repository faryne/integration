package av

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"strconv"

	"faryne.dev/model/entity/opendata/av"
	esdsl "faryne.dev/service/search"
)

// EmptyMakerNoVideos maker_no 是空字串、或文件根本沒有這個欄位（logstash 舊文件）的影片。
// 依 no.keyword 排序，用 search_after 從 after 之後接著取，補寫 maker_no 之後文件會離開條件也不會漏。
// 游標取 ES 回傳的 sort 值、不取 _source（大小寫、空白可能跟 keyword 不同）；沒有 no 的文件推不出番號，直接排除，
// 否則它們的 sort 值是空的，游標會繞回開頭變成無窮迴圈
func (videoIndexES) EmptyMakerNoVideos(_ context.Context, after string, size int) ([]av.RawVideo, string, error) {
	q := map[string]any{
		"size":    size,
		"_source": []string{"vid", "no", "makers", "vod_date"},
		"sort":    []any{map[string]any{"no.keyword": "asc"}},
		"query": map[string]any{"bool": map[string]any{
			"filter": map[string]any{"exists": map[string]any{"field": "no.keyword"}},
			"should": []any{
				map[string]any{"term": map[string]any{"maker_no.keyword": ""}},
				map[string]any{"bool": map[string]any{"must_not": map[string]any{"exists": map[string]any{"field": "maker_no"}}}},
			},
			"minimum_should_match": 1,
		}},
	}
	if after != "" {
		q["search_after"] = []string{after}
	}
	r, _, err := esdsl.Search[av.RawVideo, av.RawVideo](videoIndexName(), q)
	if err != nil {
		return nil, "", err
	}
	out, next := make([]av.RawVideo, 0, len(r.Hits.Hits)), ""
	for _, h := range r.Hits.Hits {
		out = append(out, h.Source)
		if len(h.Sort) > 0 {
			next = fmt.Sprint(h.Sort[0])
		}
	}
	return out, next, nil
}

// SetMakerNos 只改 maker_no（bulk partial update，vid → 官方番號），其他欄位不動；寫完馬上查得到
func (videoIndexES) SetMakerNos(ctx context.Context, makerNos map[int]string) error {
	if len(makerNos) == 0 {
		return nil
	}
	es, err := esClient()
	if err != nil {
		return err
	}
	var body bytes.Buffer
	enc := json.NewEncoder(&body)
	for vid, no := range makerNos {
		if err := enc.Encode(map[string]any{"update": map[string]any{"_index": videoIndexName(), "_id": strconv.Itoa(vid)}}); err != nil {
			return err
		}
		if err := enc.Encode(map[string]any{"doc": map[string]any{"maker_no": no}}); err != nil {
			return err
		}
	}
	resp, err := es.Bulk(bytes.NewReader(body.Bytes()), es.Bulk.WithContext(ctx), es.Bulk.WithRefresh("true"))
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	var r struct {
		Errors bool `json:"errors"`
		Items  []map[string]struct {
			ID     string `json:"_id"`
			Status int    `json:"status"`
			Error  any    `json:"error"`
		} `json:"items"`
	}
	if resp.IsError() {
		raw, _ := io.ReadAll(resp.Body)
		return fmt.Errorf("bulk update maker_no failed: %s %.300s", resp.Status(), raw)
	}
	if err := json.NewDecoder(resp.Body).Decode(&r); err != nil {
		return err
	}
	for _, item := range r.Items {
		for _, it := range item {
			if it.Status >= 300 {
				return fmt.Errorf("bulk update maker_no vid %s failed: status=%d error=%v", it.ID, it.Status, it.Error)
			}
		}
	}
	return nil
}
