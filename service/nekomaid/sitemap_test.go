package nekomaid

import (
	"encoding/json"
	"fmt"
	"testing"

	"faryne.dev/model/entity/nekomaid"
	"github.com/stretchr/testify/require"
)

func sitemapPage(ids ...string) *sitemapResult {
	result := &sitemapResult{}
	for _, id := range ids {
		result.Hits.Hits = append(result.Hits.Hits, sitemapHit{ID: id, Sort: json.RawMessage(`["` + id + `"]`)})
	}
	return result
}

func TestCollectSitemapArtworksReadsEveryBatch(t *testing.T) {
	first := make([]string, sitemapBatchSize)
	for i := range first {
		first[i] = fmt.Sprintf("pixiv-1-%d", i)
	}
	var afters []string
	keys, err := collectSitemapArtworks(
		artworkKeySkipper([]nekomaid.ArtworkKey{{Site: "pixiv", AuthorId: "66"}, {Site: "pixiv", AuthorId: "1", ArtworkId: "3"}}, nil),
		func(after json.RawMessage) (*sitemapResult, error) {
			afters = append(afters, string(after))
			if after == nil {
				return sitemapPage(first...), nil
			}
			return sitemapPage("tinami-9-ti123", "pixiv-66-5", "yandere-1-2", "壞掉的"), nil
		})
	require.NoError(t, err)
	require.Equal(t, []string{"", `["pixiv-1-9999"]`}, afters)
	require.Len(t, keys, sitemapBatchSize, "少一件禁抓的作品，多一件第二批的")
	require.Equal(t, "/tinami/9/123", PagePath(keys[len(keys)-1]))
	require.Equal(t, "/pixiv/1", PagePath(nekomaid.ArtworkKey{Site: "pixiv", AuthorId: "1"}))
}

func TestCollectSitemapArtworksRejectsIncompleteResult(t *testing.T) {
	_, err := collectSitemapArtworks(artworkKeySkipper(nil, nil), func(json.RawMessage) (*sitemapResult, error) {
		result := sitemapPage("pixiv-1-2")
		result.Shards.Failed = 1
		return result, nil
	})
	require.ErrorContains(t, err, "incomplete result")
}

func TestCollectSitemapArtworksSkipsUnlisted(t *testing.T) {
	keys, err := collectSitemapArtworks(artworkKeySkipper(nil, nil), func(json.RawMessage) (*sitemapResult, error) {
		result := sitemapPage("pixiv-1-1", "pixiv-1-2", "pixiv-1-3")
		hits := result.Hits.Hits
		hits[0].Source.R18, hits[0].Source.Tags = true, []string{"ロリ巨乳"}
		hits[1].Source.Tags = []string{"ロリ"}
		hits[2].Source.R18, hits[2].Source.Tags = true, []string{"水着"}
		return result, nil
	})
	require.NoError(t, err)
	require.Equal(t, []nekomaid.ArtworkKey{{Site: "pixiv", AuthorId: "1", ArtworkId: "2"}, {Site: "pixiv", AuthorId: "1", ArtworkId: "3"}}, keys)
	require.True(t, IsUnlisted(true, "Loli", nil), "不分大小寫，也看標題")
}
