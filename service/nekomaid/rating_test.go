package nekomaid

import (
	"strings"
	"testing"

	"faryne.dev/model/entity/nekomaid"
	"github.com/stretchr/testify/require"
)

func TestHasR18Tag(t *testing.T) {
	require.True(t, HasR18Tag([]string{"猫", "R-18"}))
	require.True(t, HasR18Tag([]string{"r-18g"}))
	require.False(t, HasR18Tag([]string{"R-15", "R-18以外"}))
	require.False(t, HasR18Tag(nil))
}

// 舊文件的作者 ID 是數字，轉字串時不能變成科學記號；標籤不符的不能改
func TestParseRatingFixTargets(t *testing.T) {
	targets, err := parseRatingFixTargets(strings.NewReader(`{"hits":{"hits":[
		{"_id":"a","_source":{"from":"pixiv","author_id":125768199,"artwork_id":"145841353","title":"甲","tags":["R-18"]}},
		{"_id":"b","_source":{"from":"tinami","author_id":"42730","artwork_id":"ti477145","title":"乙","tags":["R-18G"]}},
		{"_id":"c","_source":{"from":"pixiv","author_id":"1","artwork_id":"2","title":"丙","tags":["風景"]}}
	]}}`))
	require.NoError(t, err)
	require.Equal(t, []ratingFixTarget{
		{DocumentID: "a", Key: nekomaid.ArtworkKey{Site: "pixiv", AuthorId: "125768199", ArtworkId: "145841353"}, Title: "甲"},
		{DocumentID: "b", Key: nekomaid.ArtworkKey{Site: "tinami", AuthorId: "42730", ArtworkId: "ti477145"}, Title: "乙"},
	}, targets)
}

func TestSetContentFieldKeepsOtherFields(t *testing.T) {
	got, err := setContentField(`{"is_r18":"0","legacy":12345678901234567890}`, "is_r18", 1)
	require.NoError(t, err)
	require.JSONEq(t, `{"is_r18":1,"legacy":12345678901234567890}`, got)
	require.Contains(t, got, "12345678901234567890")
}
