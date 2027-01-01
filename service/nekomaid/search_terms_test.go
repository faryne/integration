package nekomaid

import (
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

func TestCleanTerms(t *testing.T) {
	require.Equal(t, []string{"Eula", "原神"}, cleanTerms([]string{" Eula ", "", "eula", "原神", "水着"}, 2))
}

func TestKeywordWords(t *testing.T) {
	require.Equal(t, []string{"原神", "水着"}, keywordWords(" 原神　水着 原神 "))
	require.Empty(t, keywordWords(" 　"))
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
	setTagConditions(empty, nil, []string{" "})
	require.Empty(t, empty)
}

func TestSetKeywordConditions(t *testing.T) {
	query := map[string]any{}
	setKeywordConditions(query, "原神 eula", func(word string) []nekomaid.ArtworkAuthor {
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
