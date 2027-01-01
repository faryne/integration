package nekomaid

import (
	"testing"

	"faryne.dev/model/entity/nekomaid"
	"faryne.dev/model/enum"
	"github.com/stretchr/testify/require"
)

func TestAuthorIdsBySite(t *testing.T) {
	require.Equal(t,
		map[enum.NekomaidSite][]string{"pixiv": {"1", "2"}, "nico": {"1"}},
		authorIdsBySite([]nekomaid.ArtworkSearchClearRow{
			{From: "pixiv", AuthorId: "1"}, {From: "Pixiv", AuthorId: "1"}, {From: "pixiv", AuthorId: "2"}, {From: "nico", AuthorId: "1"},
		}),
	)
}

// 來源站不同但 ID 相同的畫師不能混用；查不到的留空，前端會改顯示來源站
func TestSetAuthorNames(t *testing.T) {
	rows := []nekomaid.ArtworkSearchClearRow{
		{From: "Pixiv", AuthorId: "1"}, {From: "nico", AuthorId: "1"}, {From: "tinami", AuthorId: "9"},
	}
	setAuthorNames(rows, []nekomaid.ArtworkAuthor{
		{Site: "pixiv", AuthorId: "1", Nickname: " 甲 "}, {Site: "nico", AuthorId: "1", Nickname: "乙"},
	})
	require.Equal(t, []string{"甲", "乙", ""}, []string{rows[0].AuthorName, rows[1].AuthorName, rows[2].AuthorName})
}
