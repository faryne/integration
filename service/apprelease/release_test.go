package apprelease

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/require"
)

// serveReleases 假的 GitHub：依 page 參數回傳各頁
func serveReleases(t *testing.T, pages ...string) string {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		require.Equal(t, "/releases", r.URL.Path)
		body := "[]"
		for i, page := range pages {
			if r.URL.Query().Get("page") == fmt.Sprint(i+1) {
				body = page
			}
		}
		_, _ = w.Write([]byte(body))
	}))
	t.Cleanup(server.Close)
	return server.URL
}

func TestFetch(t *testing.T) {
	const assets = `"assets":[
		{"name":"checksums.txt","browser_download_url":"https://example.com/checksums.txt"},
		{"name":"joyu.apk","size":123,"digest":"sha256:abc","browser_download_url":"https://example.com/joyu.apk"}]`
	got, err := fetch(t.Context(), serveReleases(t, `[
		{"tag_name":"joyu-android-v1.9.0",`+assets+`},
		{"tag_name":"joyu-android-v1.10.0","body":"- 修正\n","published_at":"2027-01-02T03:04:05Z",`+assets+`},
		{"tag_name":"nekomaid-android-v3.0.0",`+assets+`},
		{"tag_name":"joyu-android-v2.0.0-beta",`+assets+`},
		{"tag_name":"joyu-android-v2.0.0","draft":true,`+assets+`},
		{"tag_name":"joyu-android-v2.1.0","prerelease":true,`+assets+`},
		{"tag_name":"joyu-android-v2.2.0","assets":[]}]`), Joyu.tagPrefix)
	require.NoError(t, err)
	require.Len(t, got, 2)
	// 依版本號排，不是字母順序
	require.Equal(t, "1.10.0", got[0].Version)
	require.Equal(t, "1.9.0", got[1].Version)
	require.Equal(t, "- 修正", got[0].Notes)
	require.Equal(t, "https://example.com/joyu.apk", got[0].DownloadURL)
	require.Equal(t, "abc", got[0].SHA256)
	require.EqualValues(t, 123, got[0].Size)
}

// 還沒發佈時要是空陣列，不能是 null
func TestFetchEmpty(t *testing.T) {
	got, err := fetch(t.Context(), serveReleases(t), Joyu.tagPrefix)
	require.NoError(t, err)
	require.NotNil(t, got)
	require.Empty(t, got)
}

// 別的 App 發佈很多版之後，較舊的 release 會被擠到第二頁
func TestFetchReadsNextPage(t *testing.T) {
	first := make([]map[string]string, releasesPerPage)
	for i := range first {
		first[i] = map[string]string{"tag_name": fmt.Sprintf("steamloom-writer-v0.0.%d", i)}
	}
	raw, err := json.Marshal(first)
	require.NoError(t, err)
	got, err := fetch(t.Context(), serveReleases(t, string(raw),
		`[{"tag_name":"joyu-android-v1.0.0","assets":[{"name":"joyu.apk"}]}]`), Joyu.tagPrefix)
	require.NoError(t, err)
	require.Len(t, got, 1)
}

// GitHub 限流時要回錯誤，不能當成還沒發佈
func TestFetchRateLimited(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusForbidden)
	}))
	defer server.Close()
	_, err := fetch(t.Context(), server.URL, Joyu.tagPrefix)
	require.Error(t, err)
}
