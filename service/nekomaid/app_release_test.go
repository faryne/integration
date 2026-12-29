package nekomaid

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/require"
)

func TestFetchLatestAppRelease(t *testing.T) {
	const release = `{"body":"修正\n","published_at":"2027-01-02T03:04:05Z","assets":[
		{"name":"checksums.txt","browser_download_url":"https://example.com/checksums.txt"},
		{"name":"nekomaid.apk","size":123,"digest":"sha256:abc","browser_download_url":"https://example.com/nekomaid.apk"}]}`
	serve := func(responses map[string]string) string {
		server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			body, ok := responses[r.URL.Path]
			if !ok {
				http.NotFound(w, r)
				return
			}
			_, _ = w.Write([]byte(body))
		}))
		t.Cleanup(server.Close)
		return server.URL
	}
	const refsPath = "/git/matching-refs/tags/nekomaid-android-v"
	const refs = `[{"ref":"refs/tags/nekomaid-android-v1.10.0"},{"ref":"refs/tags/nekomaid-android-v1.11.0"},
		{"ref":"refs/tags/nekomaid-android-v1.9.0"},{"ref":"refs/tags/nekomaid-android-v2.0.0-beta"}]`

	// 1.11.0 還在編譯、沒有 release：用 1.10.0，而不是字母順序最後的 1.9.0
	got, err := fetchLatestAppRelease(t.Context(), serve(map[string]string{
		refsPath: refs,
		"/releases/tags/nekomaid-android-v1.10.0": release,
		"/releases/tags/nekomaid-android-v1.9.0":  release,
	}))
	require.NoError(t, err)
	require.Equal(t, "1.10.0", got.Version)
	require.Equal(t, "修正", got.Notes)
	require.Equal(t, "https://example.com/nekomaid.apk", got.DownloadURL)
	require.Equal(t, "abc", got.SHA256)
	require.EqualValues(t, 123, got.Size)

	_, err = fetchLatestAppRelease(t.Context(), serve(map[string]string{refsPath: "[]"}))
	require.ErrorIs(t, err, ErrAppReleaseNotFound)
}

// GitHub 限流時要回錯誤，不能當成還沒發佈
func TestFetchLatestAppReleaseRateLimited(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusForbidden)
	}))
	defer server.Close()
	_, err := fetchLatestAppRelease(t.Context(), server.URL)
	require.Error(t, err)
	require.NotErrorIs(t, err, ErrAppReleaseNotFound)
}
