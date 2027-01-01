package nekomaid

import (
	"encoding/json"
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

func TestPageExistsResultStatus(t *testing.T) {
	for _, tt := range []struct {
		name, body string
		want       int
		wantErr    bool
	}{
		{"完整、沒找到", `{"timed_out":false,"_shards":{"failed":0},"hits":{"hits":[]}}`, 404, false},
		{"完整、有找到", `{"timed_out":false,"_shards":{"failed":0},"hits":{"hits":[{"_id":"a"}]}}`, 200, false},
		{"部分 shard 失敗、沒找到", `{"timed_out":false,"_shards":{"failed":1},"hits":{"hits":[]}}`, 0, true},
		{"逾時、沒找到", `{"timed_out":true,"_shards":{"failed":0},"hits":{"hits":[]}}`, 0, true},
		{"部分 shard 失敗、有找到", `{"timed_out":false,"_shards":{"failed":1},"hits":{"hits":[{"_id":"a"}]}}`, 200, false},
	} {
		t.Run(tt.name, func(t *testing.T) {
			var result pageExistsResult
			require.NoError(t, json.Unmarshal([]byte(tt.body), &result))
			got, err := result.status()
			require.Equal(t, tt.wantErr, err != nil)
			require.Equal(t, tt.want, got)
		})
	}
}
