package nekomaid

import (
	"errors"
	"fmt"
	"slices"
	"strings"
	"unicode"
	"unicode/utf8"

	"faryne.dev/model/entity/nekomaid"
	nekomaidRepo "faryne.dev/repository/nekomaid"
	"faryne.dev/service/log"
	"faryne.dev/service/search"
	"github.com/gofiber/fiber/v3"
	"go.uber.org/zap"
)

const (
	// 一次最多幾個包含／不包含的標籤、關鍵字最多拆成幾個詞，避免查詢過大。
	// 前端的上限（static_site/src/components/nekomaid/search/searchConditions.ts）要一致
	searchMaxTags  = 10
	searchMaxWords = 5
	// 一個字最多展開成 4 個字元；ES 的 regexp 上限是 1000 個字元
	searchMaxTermLen = 100
	// 畫師名符合關鍵字的最多取幾位：ES 一個 terms 條件的上限是 65,536，遠多於站上的畫師
	searchMaxAuthors = 65000
	// 打字時最多建議幾位畫師
	suggestMaxAuthors = 5
)

// ErrSearchLimit 條件超過上限。不能只查一部分，否則使用者以為已經排除的作品還會出現
var ErrSearchLimit = errors.New("搜尋條件超過上限")

// searchTerms 整理過的標籤與關鍵字
type searchTerms struct {
	tags        []string
	excludeTags []string
	words       []string
}

// parseSearchTerms 去掉空白與重複的字，超過上限時回 ErrSearchLimit
func parseSearchTerms(req SearchRequest) (searchTerms, error) {
	terms := searchTerms{
		tags:        cleanTerms(req.Tags),
		excludeTags: cleanTerms(req.ExcludeTags),
		words:       cleanTerms(strings.FieldsFunc(req.Keyword, unicode.IsSpace)),
	}
	for _, check := range []struct {
		name   string
		values []string
		limit  int
	}{
		{"包含的 tag", terms.tags, searchMaxTags},
		{"不包含的 tag", terms.excludeTags, searchMaxTags},
		{"關鍵字", terms.words, searchMaxWords},
	} {
		if len(check.values) > check.limit {
			return terms, fmt.Errorf("%w：%s最多 %d 個", ErrSearchLimit, check.name, check.limit)
		}
		if slices.ContainsFunc(check.values, func(value string) bool { return utf8.RuneCountInString(value) > searchMaxTermLen }) {
			return terms, fmt.Errorf("%w：每個%s最多 %d 個字", ErrSearchLimit, check.name, searchMaxTermLen)
		}
	}
	return terms, nil
}

// queryValues 可以重複帶的網址參數，例如 tags=原神&tags=水着
func queryValues(ctx fiber.Ctx, key string) []string {
	raw := ctx.Request().URI().QueryArgs().PeekMulti(key)
	values := make([]string, 0, len(raw))
	for _, value := range raw {
		values = append(values, string(value))
	}
	return values
}

// cleanTerms 去掉空白與重複的字（不分大小寫）
func cleanTerms(values []string) []string {
	terms := make([]string, 0, len(values))
	for _, value := range values {
		value = strings.TrimSpace(value)
		same := func(term string) bool { return strings.EqualFold(term, value) }
		if value != "" && !slices.ContainsFunc(terms, same) {
			terms = append(terms, value)
		}
	}
	return terms
}

// setTagConditions 包含的標籤每個都要有，不包含的一個都不能有；標籤完全相等才算，不分大小寫
func setTagConditions(query map[string]any, include, exclude []string) {
	for _, tag := range include {
		search.SetQuery(tagEquals(tag), true, query)
	}
	excluded := make([]map[string]any, 0, len(exclude))
	for _, tag := range exclude {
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
func setKeywordConditions(query map[string]any, words []string, findAuthors func(string) []nekomaid.ArtworkAuthor) {
	for _, word := range words {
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
	q = strings.TrimSpace(q)
	if q == "" || utf8.RuneCountInString(q) > searchMaxTermLen {
		return []nekomaid.ArtworkAuthor{}, nil
	}
	return nekomaidRepo.NewNekomaidRepository().FindAuthorsByName(nekomaidRepo.AuthorNameQuery{Keyword: q, Limit: suggestMaxAuthors})
}

// authorFinder 在這次搜尋的來源站與畫師範圍內，用名字找畫師（畫師名只存在 MySQL）。
// 讀不到時只比對標題與標籤，不讓整個搜尋失敗
func authorFinder(sites []string, authorId string) func(string) []nekomaid.ArtworkAuthor {
	return func(word string) []nekomaid.ArtworkAuthor {
		authors, err := nekomaidRepo.NewNekomaidRepository().FindAuthorsByName(nekomaidRepo.AuthorNameQuery{
			Keyword:  word,
			Sites:    sites,
			AuthorId: authorId,
			Limit:    searchMaxAuthors,
		})
		if err != nil {
			log.Logger().Warn("Find nekomaid authors by name failed", zap.Error(err))
			return nil
		}
		return authors
	}
}
