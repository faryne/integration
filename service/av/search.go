package av

import (
	"context"
	"slices"
	"strings"
	"sync"
	"time"

	"faryne.dev/model/entity"
	"faryne.dev/model/entity/opendata/av"
	avRepo "faryne.dev/repository/av"
	repoSearch "faryne.dev/repository/search"
	"faryne.dev/service/search"
)

var fVideo = func(i av.RawVideo) av.CleanVideo {
	o := av.CleanVideo{
		Url:      i.Url,
		No:       i.No,
		VodDate:  i.VodDate,
		Images:   i.Images,
		Thumb:    i.Thumb,
		Title:    i.Title,
		Labels:   i.Labels,
		Makers:   i.Makers,
		Tags:     i.Tags,
		Duration: i.Duration,
		MakerNo:  i.MakerNo,
		IsOrphan: i.IsOrphan,
		// 預約作品（即將發售索引）才有
		ReleaseStatus: i.ReleaseStatus,
	}
	if i.PublishDate != nil {
		if publishDate, ok := i.PublishDate.(string); ok {
			o.PublishDate = publishDate
		}
	}
	if i.Directors != nil {
		o.Directors = i.Directors
	}
	if i.Series != nil {
		o.Series = i.Series
	}
	if i.Actresses != nil {
		o.Actresses = i.Actresses
	}
	o.ActressIDs, o.Links = nonNil(i.ActressIDs), nonNil(i.Links)
	return o
}

// VideoSearch 影片搜尋（一頁 30 筆）；回傳整頁結果（含文件 ID 與總數）與給 API 輸出的精簡格式
func VideoSearch(input av.VideoQueryRequest) (repoSearch.Page[av.RawVideo], []av.CleanVideo, error) {
	q, err := videoIndexQuery(input)
	if err != nil {
		return repoSearch.Page[av.RawVideo]{}, nil, err
	}
	page, err := avRepo.NewVideoIndex().Search(context.Background(), q)
	if err != nil {
		return page, nil, err
	}

	rows := make([]av.CleanVideo, 0, len(page.Hits))
	for _, h := range page.Hits {
		rows = append(rows, fVideo(h.Source))
	}
	return page, rows, nil
}

// videoIndexQuery 把 API 的搜尋條件轉成索引查詢：女優頁指定是哪一位時改用 DMM 女優 ID 區分同名
// （actress 是網址上的名字，本名或別名）；對不到女優就退回照 actress 名字找，「名字（別名…）」的寫法也算。
// 搜尋與篩選統計（facets）共用，兩邊結果才會一致
// 出演可複選（共演）：女優 ID 只在剛好一位（或只帶 ID 沒帶名字）時生效，兩位以上逐一照名字比對
func videoIndexQuery(input av.VideoQueryRequest) (av.VideoIndexQuery, error) {
	q := av.VideoIndexQuery{VideoQueryRequest: input}
	names := distinctValues(input.Actress)
	if len(names) <= 1 {
		if row := resolveActress(input.XCityID, input.ManualID, input.DMMID); row != nil {
			f, err := actressVideoFilter(*row, actressPageName(*row, strings.Join(names, "")))
			if err != nil {
				return q, err
			}
			q.Actresses = []av.VideoActressFilter{f}
			return q, nil
		}
	}
	for _, name := range names {
		q.Actresses = append(q.Actresses, av.VideoActressFilter{Name: name})
	}
	return q, nil
}

// distinctValues 去頭尾空白、拿掉空值與重複，保留原順序
func distinctValues(values []string) []string {
	out := make([]string, 0, len(values))
	for _, v := range values {
		if v = strings.TrimSpace(v); v != "" && !slices.Contains(out, v) {
			out = append(out, v)
		}
	}
	return out
}

var fActress = func(i av.Actress) av.Actress {
	return i
}

func actressBirthdaySort() []map[string]any {
	return []map[string]any{
		{
			"_script": map[string]any{
				"type":  "number",
				"order": "asc",
				"script": map[string]any{
					"lang":   "painless",
					"source": "doc['birth_year'].size() == 0 || doc['birth_year'].value <= 0 ? 1 : 0",
				},
			},
		},
		{"birth_year": map[string]any{"order": "desc"}},
		{"birth_month": map[string]any{"order": "desc"}},
		{"birth_day": map[string]any{"order": "desc"}},
	}
}

func exactStringQuery(field string, value string) map[string]any {
	return map[string]any{
		"bool": map[string]any{
			"should": []map[string]any{
				{"term": map[string]any{field + ".keyword": value}},
				{"term": map[string]any{field: value}},
				{"term": map[string]any{field: strings.ToLower(value)}},
			},
			"minimum_should_match": 1,
		},
	}
}

// actressNameQuery 姓名可部分比對（「春咲」找得到「春咲あずみ」），也比對假名與別名；
// 本名完全相符排最前面，其次是別名完全相符（別名另有一位同名的本名女優時，開的是那一位）。
// 女優 index 約 1.6 萬筆，keyword 前後萬用字元的成本可以接受
func actressNameQuery(name string) map[string]any {
	pattern := "*" + search.WildcardEscaper.Replace(name) + "*"
	return map[string]any{
		"bool": map[string]any{
			"should": []map[string]any{
				{"term": map[string]any{"name.keyword": map[string]any{"value": name, "boost": 10}}},
				{"term": map[string]any{"aliases.keyword": map[string]any{"value": name, "boost": 5}}},
				{"wildcard": map[string]any{"name.keyword": map[string]any{"value": pattern}}},
				{"wildcard": map[string]any{"kana.keyword": map[string]any{"value": pattern}}},
				{"wildcard": map[string]any{"aliases.keyword": map[string]any{"value": pattern}}},
			},
			"minimum_should_match": 1,
		},
	}
}

func buildActressSearchQuery(input av.ActressQueryRequest, domains []string) map[string]any {
	page := input.Page
	if page <= 0 {
		page = 1
	}
	var q = map[string]any{
		"size": 30,
		"from": (page - 1) * 30,
		"sort": actressBirthdaySort(),
	}
	if len(domains) > 0 {
		search.SetQuery(actressDomainQuery(domains), true, q)
	}
	if name := strings.TrimSpace(input.Name); name != "" {
		search.SetQuery(actressNameQuery(name), true, q)
		// 有姓名條件時完全相符的排最前面，其餘空白女優排後面、再照生日排
		q["sort"] = append([]map[string]any{{"_score": map[string]any{"order": "desc"}}, creditLastSort}, actressBirthdaySort()...)
	}
	if input.BirthYear > 0 && input.BirthMonth > 0 && input.BirthDay > 0 {
		search.SetQuery(map[string]any{"term": map[string]any{"birth_year": input.BirthYear}}, true, q)
		search.SetQuery(map[string]any{"term": map[string]any{"birth_month": input.BirthMonth}}, true, q)
		search.SetQuery(map[string]any{"term": map[string]any{"birth_day": input.BirthDay}}, true, q)
	} else if input.BirthYear > 0 && input.BirthMonth > 0 {
		search.SetQuery(map[string]any{"term": map[string]any{"birth_year": input.BirthYear}}, true, q)
		search.SetQuery(map[string]any{"term": map[string]any{"birth_month": input.BirthMonth}}, true, q)
	} else if input.BirthYear > 0 {
		search.SetQuery(map[string]any{"term": map[string]any{"birth_year": input.BirthYear}}, true, q)
	} else if input.BirthMonth > 0 {
		// 不給年份：當月壽星，依生日日期排（joyu 首頁「近期生日」）；再給 birth_day 時只取那天（含）以後，
		// 首頁用它列「今天到月底」。後面的罩杯、三圍條件仍會改掉排序
		search.SetQuery(map[string]any{"term": map[string]any{"birth_month": input.BirthMonth}}, true, q)
		if input.BirthDay > 0 {
			search.SetQuery(map[string]any{"range": map[string]any{"birth_day": map[string]any{"gte": input.BirthDay}}}, true, q)
		}
		q["sort"] = []map[string]any{{"birth_day": map[string]any{"order": "asc"}}, {"birth_year": map[string]any{"order": "desc"}}}
	}
	// 出生年份區間不改排序：預設就是年份由新到舊
	if cond := actressSizeQuery("birth_year", input.BirthYears); cond != nil {
		search.SetQuery(cond, true, q)
	}
	if cups := actressCups(input); len(cups) > 0 {
		search.SetQuery(actressCupQuery(cups), true, q)
		q["sort"] = map[string]any{"cup.keyword": map[string]any{"order": "desc", "unmapped_type": "keyword"}}
	}
	if bloodType := strings.ToUpper(strings.TrimSpace(input.BloodType)); bloodType != "" {
		search.SetQuery(exactStringQuery("blood", bloodType), true, q)
	}
	// 三圍與身高的區間條件；有條件時也改依該欄位由大到小排序（後面的條件優先，維持原本行為）
	for _, size := range []struct {
		field  string
		values []int
	}{
		{"bust", input.B},
		{"waist", input.W},
		{"hips", input.H},
		{"height", input.Height},
	} {
		if cond := actressSizeQuery(size.field, size.values); cond != nil {
			search.SetQuery(cond, true, q)
			q["sort"] = map[string]any{size.field: map[string]any{"order": "desc"}}
		}
	}
	return q
}

// actressCups 合併 cup=A（單選）與 cups=A,B,D（複選）兩種寫法，轉大寫並去掉重複
func actressCups(input av.ActressQueryRequest) []string {
	var cups []string
	for _, cup := range append([]string{input.Cup}, strings.Split(input.Cups, ",")...) {
		if cup = strings.ToUpper(strings.TrimSpace(cup)); cup != "" && !slices.Contains(cups, cup) {
			cups = append(cups, cup)
		}
	}
	return cups
}

// actressCupQuery 複選罩杯是「符合任一個」：A、B、D 選三個就是 A 或 B 或 D
func actressCupQuery(cups []string) map[string]any {
	if len(cups) == 1 {
		return exactStringQuery("cup", cups[0])
	}
	should := make([]map[string]any, 0, len(cups))
	for _, cup := range cups {
		should = append(should, exactStringQuery("cup", cup))
	}
	return map[string]any{"bool": map[string]any{"should": should, "minimum_should_match": 1}}
}

// actressSizeQuery 三圍／身高／出生年份的條件：[N] 是剛好 N，[min, max] 是區間。
// 沒資料的女優存成 0（約 45%），有條件時一律排除，不然「胸圍 70 以下」會把沒資料的全部列出來；
// 上限含本身（「70 以下」包含 70），上限 0 代表不限（「80 以上」前端送的是 [80, 0]）
func actressSizeQuery(field string, values []int) map[string]any {
	switch len(values) {
	case 1:
		if values[0] <= 0 {
			return nil
		}
		return map[string]any{"term": map[string]any{field: values[0]}}
	case 2:
		bound := map[string]any{"gte": max(values[0], 1)}
		if values[1] > 0 {
			bound["lte"] = values[1]
		}
		return map[string]any{"range": map[string]any{field: bound}}
	}
	return nil
}

// actressSearchDomains 有實際資料的女優來源（xcity＋手動上稿）：股市、主題、別名同步、同名判斷等統計只看這兩個
var actressSearchDomains = []string{actressDomainXCity, av.ActressDomainManual}

// actressPublicDomains 讀者看得到的女優來源：再加上影片出演名單自動建的空白女優（credit），
// 女優搜尋、女優頁、出演卡、修改上稿、追蹤用這組
var actressPublicDomains = append(slices.Clone(actressSearchDomains), av.ActressDomainCredit)

// creditLastSort 空白女優排在有資料的女優後面（分數相同時）；舊文件沒有 domain 欄位要先判斷
var creditLastSort = map[string]any{"_script": map[string]any{
	"type": "number", "order": "asc",
	"script": map[string]any{"lang": "painless", "source": "doc.containsKey('domain.keyword') && doc['domain.keyword'].size() > 0 && doc['domain.keyword'].value == params.d ? 1 : 0", "params": map[string]any{"d": av.ActressDomainCredit}},
}}

// actressDomainQuery 女優來源屬於其中之一
func actressDomainQuery(domains []string) map[string]any {
	should := make([]map[string]any, 0, len(domains))
	for _, d := range domains {
		should = append(should, exactStringQuery("domain", d))
	}
	return map[string]any{"bool": map[string]any{"should": should, "minimum_should_match": 1}}
}

// xcity 資料是否已經夠多：結果幾乎不會變，放記憶體快取 1 小時，女優搜尋每次少打一次 ES（查詢失敗不快取）
var xcityReadyCache struct {
	sync.Mutex
	ready   bool
	checked time.Time
}

const xcityReadyTTL = time.Hour

func xcityActressIndexReady() (bool, error) {
	c := &xcityReadyCache
	c.Lock()
	defer c.Unlock()
	if !c.checked.IsZero() && time.Since(c.checked) < xcityReadyTTL {
		return c.ready, nil
	}
	q := map[string]any{
		"size": 0,
	}
	search.SetQuery(exactStringQuery("domain", actressDomainXCity), true, q)

	r, _, err := search.Search[av.Actress, av.Actress](actressIndexName(), q, fActress)
	if err != nil {
		return false, err
	}
	c.ready, c.checked = r.Hits.Total.Value >= 1000, time.Now()
	return c.ready, nil
}

func ActressSearch(input av.ActressQueryRequest) (*entity.ElasticSearchResponse[av.Actress], []av.Actress, error) {
	// xcity 資料夠多時只搜 xcity、手動上稿與空白女優（排除舊的 dmm 來源）；不夠時不限來源
	domains := actressPublicDomains
	if ready, err := xcityActressIndexReady(); err != nil {
		return nil, nil, err
	} else if !ready {
		domains = nil
	}
	q := buildActressSearchQuery(input, domains)
	// 女優頁指定是哪一位（改名後也找得回來）；指定了卻對不到就回空結果，讓頁面自己決定怎麼退回用名字查
	if input.XCityID > 0 || input.ManualID > 0 || strings.TrimSpace(input.DMMID) != "" {
		if row := resolveActress(input.XCityID, input.ManualID, input.DMMID); row != nil {
			search.SetQuery(exactStringQuery("domain", row.Domain), true, q)
			search.SetQuery(map[string]any{"term": map[string]any{"aid": row.ID}}, true, q)
		} else {
			search.SetQuery(map[string]any{"match_none": map[string]any{}}, true, q)
		}
	}

	return search.Search[av.Actress, av.Actress](actressIndexName(), q, fActress)
}
