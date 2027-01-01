package sns

import (
	"errors"
	"testing"

	modelSNS "faryne.dev/model/entity/sns"
	"github.com/stretchr/testify/require"
)

func stubForbiddenPage(t *testing.T, forbidden bool, err error) *string {
	t.Helper()
	original := nekomaidPageForbidden
	t.Cleanup(func() { nekomaidPageForbidden = original })
	got := new(string)
	nekomaidPageForbidden = func(path string) (bool, error) {
		*got = path
		return forbidden, err
	}
	return got
}

func TestRenderNekomaidGone(t *testing.T) {
	path := stubForbiddenPage(t, true, nil)
	html, gone, err := RenderNekomaidGone("pixiv/12/345")
	require.NoError(t, err)
	require.True(t, gone)
	require.Equal(t, "/pixiv/12/345", *path)
	require.Contains(t, html, `content="noindex, nofollow"`)
	require.Contains(t, html, "頁面已移除")
	require.NotContains(t, html, "345", "不能留下作品的資訊")
	require.NotContains(t, html, "location.replace", "轉址會讓搜尋引擎以為是搬家")
}

// 社群預覽也要回 410，不能拿快取裡的作品標題出來
func TestRenderHTMLForbiddenNekomaidPage(t *testing.T) {
	stubForbiddenPage(t, true, nil)
	html, status, err := RenderHTML(modelSNS.RenderRequest{Path: "nekomaid/pixiv/12/345"})
	require.NoError(t, err)
	require.Equal(t, 410, status)
	require.Contains(t, html, "頁面已移除")
}

// 查不到名單時不能回 410，否則正常的頁面會被搜尋引擎移除
func TestRenderNekomaidGoneKeepsPageOnError(t *testing.T) {
	stubForbiddenPage(t, false, errors.New("db down"))
	_, gone, err := RenderNekomaidGone("pixiv/12/345")
	require.NoError(t, err)
	require.False(t, gone)
}
