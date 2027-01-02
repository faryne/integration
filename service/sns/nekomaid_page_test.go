package sns

import (
	"errors"
	"net/http"
	"testing"

	"faryne.dev/model/entity"
	"faryne.dev/model/entity/nekomaid"
	nekomaidService "faryne.dev/service/nekomaid"
	"github.com/stretchr/testify/require"
)

func stubNekomaidDetail(t *testing.T, detail *nekomaid.ArtworkDetailResponse, err error) {
	t.Helper()
	stubPageStatus(t, http.StatusOK, nil)
	original := fetchNekomaidDetail
	t.Cleanup(func() { fetchNekomaidDetail = original })
	fetchNekomaidDetail = func(string, string, string, int, string) (*nekomaid.ArtworkDetailResponse, error) {
		return detail, err
	}
}

func TestNekomaidArtworkPageForSearchEngines(t *testing.T) {
	detail := &nekomaid.ArtworkDetailResponse{
		Artwork: nekomaid.ArtworkSearchClearRow{From: "pixiv", AuthorId: "12", ArtworkId: "345", Title: "<貓>", Tags: []string{"猫"}, Thumb: "http://cdn.example.com/a.jpg"},
		Author:  &nekomaid.ArtworkAuthor{Nickname: "畫師甲"},
		Recommendations: []nekomaid.ArtworkSearchClearRow{
			{From: "tinami", AuthorId: "9", ArtworkId: "ti7", Title: "全年齡作品"},
			{From: "pixiv", AuthorId: "8", ArtworkId: "6", Title: "成人作品", IsR18: true},
		},
	}
	stubNekomaidDetail(t, detail, nil)

	html, status, err := RenderNekomaidPage("nekomaid/pixiv/12/345")
	require.NoError(t, err)
	require.Equal(t, http.StatusOK, status)
	for _, want := range []string{
		`<title>&lt;貓&gt; | 難以名狀的抓圖器</title>`,
		`<link rel="canonical" href="https://neko.maid.tw/pixiv/12/345">`,
		`<img src="https://cdn.example.com/a.jpg" alt="&lt;貓&gt;">`,
		`<a href="https://neko.maid.tw/pixiv/12">畫師甲</a>`,
		`<a href="https://neko.maid.tw/tinami/9/7">全年齡作品</a>`,
	} {
		require.Contains(t, html, want)
	}
	require.NotContains(t, html, "location.replace", "轉址會讓搜尋引擎以為是搬家")
	require.NotContains(t, html, `name="rating"`)
	require.NotContains(t, html, "成人作品", "全年齡的頁面不列 R18 的相關作品")

	detail.Artwork.IsR18 = true
	html, _, err = RenderNekomaidPage("nekomaid/pixiv/12/345")
	require.NoError(t, err)
	require.Contains(t, html, `<meta name="rating" content="adult">`)
	require.Contains(t, html, "成人作品")

	detail.Artwork.Tags = []string{"ロリ"}
	html, status, err = RenderNekomaidPage("nekomaid/pixiv/12/345")
	require.NoError(t, err)
	require.Equal(t, http.StatusOK, status)
	require.Contains(t, html, `content="noindex, nofollow"`)
	require.NotContains(t, html, "12/345")
}

// 資料讀不到時交給前端顯示，不能讓搜尋引擎收到空白頁或錯誤
func TestNekomaidPageFallsBackToFrontend(t *testing.T) {
	stubNekomaidDetail(t, nil, errors.New("es down"))
	html, status, err := RenderNekomaidPage("nekomaid/pixiv/12/345")
	require.NoError(t, err)
	require.Equal(t, http.StatusOK, status)
	require.Empty(t, html)
}

func TestNekomaidAuthorPageForSearchEngines(t *testing.T) {
	original := searchNekomaid
	t.Cleanup(func() { searchNekomaid = original })
	searchNekomaid = func(req nekomaidService.SearchRequest) (*nekomaid.ArtworkSearchResponse, error) {
		require.Equal(t, nekomaidService.SearchRequest{Site: "pixiv", AuthorId: "12"}, req)
		return &entity.CommonESPaginationOutput[nekomaid.ArtworkSearchPayload]{Total: 40, Data: nekomaid.ArtworkSearchPayload{
			Items: []nekomaid.ArtworkSearchClearRow{{From: "pixiv", AuthorId: "12", ArtworkId: "345", Title: "作品", IsR18: true}},
		}}, nil
	}

	page, err := nekomaidAuthorPage("pixiv", "12")
	require.NoError(t, err)
	require.Equal(t, "作者 12 的作品", page.Title)
	require.Equal(t, "作者 12 在 Pixiv 的作品，共收錄 40 件。", page.Description)
	require.True(t, page.Adult)
	require.Equal(t, "https://neko.maid.tw/pixiv/12/345", page.Artworks[0].URL)
}
