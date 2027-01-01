package nekomaid

import (
	"fmt"
	"strings"
	"testing"

	"faryne.dev/model/entity/nekomaid"
	"faryne.dev/model/enum"
	"github.com/gofiber/fiber/v3"
	"github.com/stretchr/testify/require"
	"github.com/valyala/fasthttp"
)

// mustOf 組好的查詢裡的 must 條件
func mustOf(query map[string]any) []map[string]any {
	return query["query"].(map[string]any)["bool"].(map[string]any)["must"].([]map[string]any)
}

func TestParseSearchTerms(t *testing.T) {
	terms, err := parseSearchTerms(SearchRequest{
		Keyword:     " 原神　水着 原神 ",
		Tags:        []string{" Eula ", "", "eula"},
		ExcludeTags: []string{" "},
	})
	require.NoError(t, err)
	require.Equal(t, searchTerms{tags: []string{"Eula"}, excludeTags: []string{}, words: []string{"原神", "水着"}}, terms)
}

// 超過上限要說出來，不能只查前面幾個
func TestParseSearchTermsLimit(t *testing.T) {
	tags := make([]string, searchMaxTags+1)
	for i := range tags {
		tags[i] = fmt.Sprint("t", i)
	}
	long := strings.Repeat("長", searchMaxTermLen+1)
	for name, req := range map[string]SearchRequest{
		"包含太多":   {Tags: tags},
		"不包含太多":  {ExcludeTags: tags},
		"關鍵字太多":  {Keyword: "a b c d e f"},
		"tag 太長": {ExcludeTags: []string{long}},
		"關鍵字太長":  {Keyword: long},
	} {
		_, err := parseSearchTerms(req)
		require.ErrorIs(t, err, ErrSearchLimit, name)
	}
	_, err := parseSearchTerms(SearchRequest{Tags: tags[1:], ExcludeTags: tags[1:], Keyword: "a b c d e"})
	require.NoError(t, err)
}

func TestQueryValues(t *testing.T) {
	app := fiber.New()
	ctx := app.AcquireCtx(&fasthttp.RequestCtx{})
	defer app.ReleaseCtx(ctx)
	ctx.Request().SetRequestURI("/nekomaid?tags=%E5%8E%9F%E7%A5%9E&tags=a%2Cb&tag=x")
	require.Equal(t, []string{"原神", "a,b"}, queryValues(ctx, "tags"))
	require.Empty(t, queryValues(ctx, "exclude_tags"))
}

// 包含的標籤各自一個 must，不包含的放在同一個 must_not
func TestSetTagConditions(t *testing.T) {
	query := map[string]any{}
	setTagConditions(query, []string{"Eula", "水着"}, []string{"C100"})
	require.Equal(t, []map[string]any{
		regexpQuery("tags.keyword", "[eE][uU][lL][aA]"),
		regexpQuery("tags.keyword", "水着"),
		{"bool": map[string]any{"must_not": []map[string]any{regexpQuery("tags.keyword", "[cC]100")}}},
	}, mustOf(query))

	empty := map[string]any{}
	setTagConditions(empty, nil, nil)
	require.Empty(t, empty)
}

func TestSetKeywordConditions(t *testing.T) {
	query := map[string]any{}
	setKeywordConditions(query, []string{"原神", "eula"}, func(word string) []nekomaid.ArtworkAuthor {
		if word != "eula" {
			return nil
		}
		return []nekomaid.ArtworkAuthor{
			{Site: enum.NekomaidSite("pixiv"), AuthorId: "1"},
			{Site: enum.NekomaidSite("nico"), AuthorId: "1"},
			{Site: enum.NekomaidSite("pixiv"), AuthorId: "2"},
		}
	})
	must := mustOf(query)
	require.Len(t, must, 2, "每個詞都要符合")
	shouldOf := func(i int) []map[string]any {
		return must[i]["bool"].(map[string]any)["should"].([]map[string]any)
	}
	require.Equal(t, []map[string]any{
		regexpQuery("title.keyword", ".*原神.*"),
		regexpQuery("tags.keyword", ".*原神.*"),
	}, shouldOf(0))
	require.Len(t, shouldOf(1), 4, "標題、標籤，加上兩個來源站的畫師")
	require.Equal(t, map[string]any{"bool": map[string]any{"filter": []map[string]any{
		{"match": map[string]any{"from": "pixiv"}},
		{"terms": map[string]any{"author_id": []string{"1", "2"}}},
	}}}, shouldOf(1)[2])
}
