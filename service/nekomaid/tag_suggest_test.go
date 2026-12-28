package nekomaid

import (
	"testing"

	"github.com/stretchr/testify/require"
)

func TestContainsPattern(t *testing.T) {
	require.Equal(t, `.*風\(\*\).*`, containsPattern("風(*)"))
	require.Equal(t, ".*[rR]-18.*", containsPattern("r-18"))
}

// 只看全年齡時要帶分級條件，R18 作品的標籤才不會出現在選項
func TestTagSuggestQueryRating(t *testing.T) {
	filters := func(rating string) []map[string]any {
		return tagSuggestQuery("風", rating)["query"].(map[string]any)["bool"].(map[string]any)["filter"].([]map[string]any)
	}
	require.Len(t, filters(""), 1)
	require.Equal(t, map[string]any{"term": map[string]any{"r18": false}}, filters("2")[1])
	require.Equal(t, map[string]any{"term": map[string]any{"r18": true}}, filters("3")[1])
}
