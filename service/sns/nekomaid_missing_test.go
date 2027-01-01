package sns

import (
	"context"
	"errors"
	"net/http"
	"testing"

	modelSNS "faryne.dev/model/entity/sns"
	"github.com/stretchr/testify/require"
)

func stubPageStatus(t *testing.T, status int, err error) {
	t.Helper()
	original := nekomaidPageStatus
	t.Cleanup(func() { nekomaidPageStatus = original })
	nekomaidPageStatus = func(_ context.Context, path string) (int, error) {
		require.Equal(t, "/nekomaid/pixiv/12/345", path)
		return status, err
	}
}

// 搜尋引擎與社群預覽都要回對的狀態碼，不能拿快取裡的作品標題出來
func TestNekomaidMissingPage(t *testing.T) {
	const path = "nekomaid/pixiv/12/345"
	for status, title := range map[int]string{http.StatusGone: "頁面已移除", http.StatusNotFound: "找不到頁面"} {
		stubPageStatus(t, status, nil)
		html, got, err := RenderNekomaidMissing(path)
		require.NoError(t, err)
		require.Equal(t, status, got)
		require.Contains(t, html, title)
		require.Contains(t, html, `content="noindex, nofollow"`)
		require.NotContains(t, html, "345", "不能留下作品的資訊")
		require.NotContains(t, html, "location.replace", "轉址會讓搜尋引擎以為是搬家")

		preview, got, err := RenderHTML(modelSNS.RenderRequest{Path: path})
		require.NoError(t, err)
		require.Equal(t, status, got)
		require.Equal(t, html, preview)
	}
}

// 查詢失敗時不能回 404 或 410，否則正常的頁面會被搜尋引擎移除
func TestNekomaidMissingPageKeepsPageOnError(t *testing.T) {
	stubPageStatus(t, 0, errors.New("db down"))
	html, status, err := RenderNekomaidMissing("nekomaid/pixiv/12/345")
	require.NoError(t, err)
	require.Equal(t, http.StatusOK, status)
	require.Empty(t, html)
}
