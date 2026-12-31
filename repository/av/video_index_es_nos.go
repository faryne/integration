package av

import (
	"context"
	"strings"

	"faryne.dev/model/entity/opendata/av"
	"faryne.dev/repository/search"
	esdsl "faryne.dev/service/search"
)

// FindByNos 依番號取影片：舊資料的 no 是大寫、同步過或新資料是小寫，兩種都放進 terms
func (videoIndexES) FindByNos(_ context.Context, nos []string, page int, byDate bool) (search.Page[av.RawVideo], error) {
	if len(nos) == 0 {
		return search.Page[av.RawVideo]{}, nil
	}
	q := map[string]any{"query": noTerms(nos)}
	if byDate {
		page = max(page, 1)
		q["size"], q["from"] = videoPageSize, (page-1)*videoPageSize
		q["sort"] = []any{map[string]any{"vod_date": map[string]any{"order": "desc"}}}
	} else {
		q["size"] = len(nos)
	}
	r, _, err := esdsl.Search[av.RawVideo, av.RawVideo](videoIndexName(), q)
	if err != nil {
		return search.Page[av.RawVideo]{}, err
	}
	out := search.Page[av.RawVideo]{Total: r.Hits.Total.Value, Hits: make([]search.Hit[av.RawVideo], 0, len(r.Hits.Hits))}
	for _, h := range r.Hits.Hits {
		out.Hits = append(out.Hits, search.Hit[av.RawVideo]{ID: h.Id, Source: h.Source})
	}
	return out, nil
}

// noTerms 番號等於 nos 其中之一，大小寫都認
func noTerms(nos []string) map[string]any {
	values := make([]string, 0, len(nos)*2)
	for _, no := range nos {
		values = append(values, strings.ToLower(no), strings.ToUpper(no))
	}
	return map[string]any{"terms": map[string]any{"no.keyword": values}}
}

func (videoIndexES) UpcomingNos(_ context.Context, nos []string) (map[string]bool, error) {
	out := map[string]bool{}
	if len(nos) == 0 {
		return out, nil
	}
	r, _, err := esdsl.Search[av.RawVideo, av.RawVideo](videoIndexName(), map[string]any{
		"size":    len(nos),
		"_source": []string{"no"},
		"query": map[string]any{"bool": map[string]any{"filter": []any{
			noTerms(nos),
			map[string]any{"range": map[string]any{"vod_date": map[string]any{"gte": jstTomorrow()}}},
		}}},
	})
	if err != nil {
		return nil, err
	}
	for _, h := range r.Hits.Hits {
		out[strings.ToLower(h.Source.No)] = true
	}
	return out, nil
}

// findByMakerNoMaxHits 一次最多回幾筆：一頁 MGStage 清單最多 120 部，同一個番號偶爾會撞到幾部，留足空間
const findByMakerNoMaxHits = 1000

func (videoIndexES) FindByMakerNoCandidates(_ context.Context, makerNos, noSuffixes []string) ([]av.RawVideo, error) {
	if len(makerNos)+len(noSuffixes) == 0 {
		return nil, nil
	}
	should := []map[string]any{{"terms": map[string]any{"maker_no.keyword": makerNos}}}
	// leading wildcard 要掃整個 term dictionary，所以只給 maker_no 比不到的那幾部用；
	// 舊資料的 no 是大寫、Go 同步過的是小寫，兩種都要比
	for _, s := range noSuffixes {
		for _, v := range []string{strings.ToLower(s), strings.ToUpper(s)} {
			should = append(should, map[string]any{"wildcard": map[string]any{"no.keyword": map[string]any{"value": "*" + esdsl.WildcardEscaper.Replace(v)}}})
		}
	}
	q := map[string]any{
		"size":    findByMakerNoMaxHits,
		"_source": []string{"vid", "no", "maker_no", "source"},
		"query":   map[string]any{"bool": map[string]any{"should": should, "minimum_should_match": 1}},
	}
	r, _, err := esdsl.Search[av.RawVideo, av.RawVideo](videoIndexName(), q)
	if err != nil {
		return nil, err
	}
	out := make([]av.RawVideo, 0, len(r.Hits.Hits))
	for _, h := range r.Hits.Hits {
		out = append(out, h.Source)
	}
	return out, nil
}

// SearchAny 每組條件轉成一個 query 放進 should（符合任一組就算），一次查完
func (videoIndexES) SearchAny(_ context.Context, queries []av.VideoIndexQuery, page int, sort string) (search.Page[av.RawVideo], error) {
	if len(queries) == 0 {
		return search.Page[av.RawVideo]{}, nil
	}
	should := make([]map[string]any, 0, len(queries))
	for _, q := range queries {
		should = append(should, videoConditionQuery(q))
	}
	page = max(page, 1)
	q := map[string]any{
		"size": videoPageSize, "from": (page - 1) * videoPageSize, "sort": videoSort(sort),
		"query": map[string]any{"bool": map[string]any{"should": should, "minimum_should_match": 1}},
	}
	r, _, err := esdsl.Search[av.RawVideo, av.RawVideo](videoIndexName(), q)
	if err != nil {
		return search.Page[av.RawVideo]{}, err
	}
	out := search.Page[av.RawVideo]{Total: r.Hits.Total.Value, Hits: make([]search.Hit[av.RawVideo], 0, len(r.Hits.Hits))}
	for _, h := range r.Hits.Hits {
		out.Hits = append(out.Hits, search.Hit[av.RawVideo]{ID: h.Id, Source: h.Source})
	}
	return out, nil
}
