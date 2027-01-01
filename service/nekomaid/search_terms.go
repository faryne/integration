package nekomaid

import (
	"slices"
	"strings"
	"unicode"

	"faryne.dev/model/entity/nekomaid"
	nekomaidRepo "faryne.dev/repository/nekomaid"
	"faryne.dev/service/log"
	"faryne.dev/service/search"
	"github.com/gofiber/fiber/v3"
	"go.uber.org/zap"
)

const (
	// 一次最多幾個包含／不包含的標籤、關鍵字最多拆成幾個詞，避免查詢過大
	searchMaxTags  = 10
	searchMaxWords = 5
	// 一個字最多展開成 4 個字元；ES 的 regexp 上限是 1000 個字元
	searchMaxTermLen = 100
	// 畫師名符合關鍵字的最多取幾位
	searchMaxAuthors = 200
	// 打字時最多建議幾位畫師
	suggestMaxAuthors = 5
)

// queryValues 可以重複帶的網址參數，例如 tags=原神&tags=水着
func queryValues(ctx fiber.Ctx, key string) []string {
	raw := ctx.Request().URI().QueryArgs().PeekMulti(key)
	values := make([]string, 0, len(raw))
	for _, value := range raw {
		values = append(values, string(value))
	}
	return values
}

// cleanTerms 去掉空白與重複的字（不分大小寫），最多留 limit 個
func cleanTerms(values []string, limit int) []string {
	terms := make([]string, 0, len(values))
	for _, value := range values {
		value = strings.TrimSpace(value)
		if runes := []rune(value); len(runes) > searchMaxTermLen {
			value = string(runes[:searchMaxTermLen])
		}
		same := func(term string) bool { return strings.EqualFold(term, value) }
		if value != "" && len(terms) < limit && !slices.ContainsFunc(terms, same) {
			terms = append(terms, value)
		}
	}
	return terms
}

// keywordWords 關鍵字用空白（含全形空白）拆開，每個詞都要符合
func keywordWords(keyword string) []string {
	return cleanTerms(strings.FieldsFunc(keyword, unicode.IsSpace), searchMaxWords)
}

// setTagConditions 包含的標籤每個都要有，不包含的一個都不能有；標籤完全相等才算，不分大小寫
func setTagConditions(query map[string]any, include, exclude []string) {
	for _, tag := range cleanTerms(include, searchMaxTags) {
		search.SetQuery(tagEquals(tag), true, query)
	}
	excluded := make([]map[string]any, 0, len(exclude))
	for _, tag := range cleanTerms(exclude, searchMaxTags) {
		excluded = append(excluded, tagEquals(tag))
	}
	if len(excluded) > 0 {
		search.SetQuery(map[string]any{"bool": map[string]any{"must_not": excluded}}, true, query)
	}
}

func tagEquals(tag string) map[string]any {
	return regexpQuery("tags.keyword", caseInsensitivePattern(tag))
}

func regexpQuery(field, pattern string) map[string]any {
	return map[string]any{"regexp": map[string]any{field: map[string]any{"value": pattern}}}
}

// setKeywordConditions 每個詞都要出現在標題、標籤或畫師名的其中一處
func setKeywordConditions(query map[string]any, keyword string, findAuthors func(string) []nekomaid.ArtworkAuthor) {
	for _, word := range keywordWords(keyword) {
		pattern := containsPattern(word)
		should := []map[string]any{
			regexpQuery("title.keyword", pattern),
			regexpQuery("tags.keyword", pattern),
		}
		should = append(should, authorConditions(findAuthors(word))...)
		search.SetQuery(map[string]any{"bool": map[string]any{
			"should":               should,
			"minimum_should_match": 1,
		}}, true, query)
	}
}

// authorConditions 不同來源站的畫師 ID 可能相同，所以依來源站分開比對
func authorConditions(authors []nekomaid.ArtworkAuthor) []map[string]any {
	idsBySite := map[string][]string{}
	sites := make([]string, 0)
	for _, author := range authors {
		site := string(author.Site)
		if _, ok := idsBySite[site]; !ok {
			sites = append(sites, site)
		}
		idsBySite[site] = append(idsBySite[site], author.AuthorId)
	}
	conditions := make([]map[string]any, 0, len(sites))
	for _, site := range sites {
		conditions = append(conditions, map[string]any{"bool": map[string]any{"filter": []map[string]any{
			{"match": map[string]any{"from": site}},
			{"terms": map[string]any{"author_id": idsBySite[site]}},
		}}})
	}
	return conditions
}

// SuggestAuthors 打字時列出名字包含 q 的畫師
func SuggestAuthors(q string) ([]nekomaid.ArtworkAuthor, error) {
	words := cleanTerms([]string{q}, 1)
	if len(words) == 0 {
		return []nekomaid.ArtworkAuthor{}, nil
	}
	return nekomaidRepo.NewNekomaidRepository().FindAuthorsByName(words[0], suggestMaxAuthors)
}

// findAuthorsByName 畫師名只存在 MySQL。讀不到時只比對標題與標籤，不讓整個搜尋失敗
func findAuthorsByName(word string) []nekomaid.ArtworkAuthor {
	authors, err := nekomaidRepo.NewNekomaidRepository().FindAuthorsByName(word, searchMaxAuthors)
	if err != nil {
		log.Logger().Warn("Find nekomaid authors by name failed", zap.Error(err))
		return nil
	}
	return authors
}
