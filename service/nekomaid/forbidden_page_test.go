package nekomaid

import (
	"testing"

	"github.com/stretchr/testify/require"
)

func TestParsePagePath(t *testing.T) {
	for path, want := range map[string][]string{
		"/pixiv/12/345":          {"pixiv", "12", "345"},
		"/nekomaid/pixiv/12/345": {"pixiv", "12", "345"},
		"/nico/12/":              {"nico", "12", ""},
		"/tinami/9":              {"tinami", "9", ""},
		"/tinami/9/123":          {"tinami", "9", "ti123"},
		"/tinami/9/ti123":        {"tinami", "9", "ti123"},
	} {
		site, authorID, artworkID, ok := parsePagePath(path)
		require.True(t, ok, path)
		require.Equal(t, want, []string{site, authorID, artworkID}, path)
	}
	for _, path := range []string{"/", "/pixiv", "/tools/app", "/nekomaid", "/pixiv/1/2/3", "/data/pixiv/1"} {
		_, _, _, ok := parsePagePath(path)
		require.False(t, ok, path)
	}
}
