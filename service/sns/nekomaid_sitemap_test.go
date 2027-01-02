package sns

import (
	"strings"
	"testing"

	"faryne.dev/model/entity/nekomaid"
	"github.com/stretchr/testify/require"
)

func TestBuildNekomaidSitemapsSplitsFiles(t *testing.T) {
	files, err := buildNekomaidSitemaps([]nekomaid.ArtworkKey{
		{Site: "pixiv", AuthorId: "1", ArtworkId: "2"},
		{Site: "pixiv", AuthorId: "1", ArtworkId: "3"},
		{Site: "tinami", AuthorId: "1", ArtworkId: "ti4"},
	}, 4)
	require.NoError(t, err)
	require.Len(t, files, 3)
	require.Contains(t, files["sitemap.xml"], "<sitemapindex")
	require.Contains(t, files["sitemap.xml"], "<loc>https://neko.maid.tw/sitemap-2.xml</loc>")
	require.Equal(t, 4, strings.Count(files["sitemap-1.xml"], "<url>"))
	all := files["sitemap-1.xml"] + files["sitemap-2.xml"]
	require.Equal(t, 7, strings.Count(all, "<url>"), "首頁、抓圖工具、3 件作品、2 位畫師")
	require.Equal(t, 1, strings.Count(all, "<loc>https://neko.maid.tw/pixiv/1</loc>"), "同一位畫師只列一次")
	require.Contains(t, all, "<loc>https://neko.maid.tw/tinami/1/4</loc>")
}
