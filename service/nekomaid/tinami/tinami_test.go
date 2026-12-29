package tinami

import (
	"encoding/xml"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/require"
)

// 回應範例取自 https://www.tinami.com/api/ 的 /content/info
func TestGetRejectsResponseWithoutArtwork(t *testing.T) {
	cases := map[string]struct {
		body string
		want error
	}{
		"登錄使用者限定":  {`<rsp stat="user_only"><err msg="この作品は登録ユーザー限定の作品です。 "/></rsp>`, ErrUserOnly},
		"最愛使用者限定":  {`<rsp stat="bookmark_user_only"><creator id="1234"/><err msg="この作品はお気に入りユーザー限定の作品です。 "/></rsp>`, ErrBookmarkUserOnly},
		"小說沒有圖片":   {`<rsp stat="ok"><content type="novel"><title>t</title><creator id="1"/><pages total="1"><page>x</page></pages></content></rsp>`, ErrEmptyArtwork},
		"成功但沒有作品":  {`<rsp stat="ok"></rsp>`, ErrEmptyArtwork},
		"插畫沒有圖片網址": {`<rsp stat="ok"><content type="illust"><creator id="1"/></content></rsp>`, ErrEmptyArtwork},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			artwork, err := getFrom(t, tc.body)
			require.ErrorIs(t, err, tc.want)
			require.Nil(t, artwork)
		})
	}
}

func TestGetReportsTinamiErrorMessage(t *testing.T) {
	_, err := getFrom(t, `<rsp stat="fail"><err msg="作品が見つかりません "/></rsp>`)
	require.EqualError(t, err, "TINAMI 回傳錯誤（fail）：作品が見つかりません")
}

func TestGetHidesAPIKeyWhenConnectionFails(t *testing.T) {
	server := httptest.NewServer(http.NotFoundHandler())
	server.Close()
	_, err := (&instance{ApiKey: "secret-key", Base: server.URL}).Get("1")
	require.Error(t, err)
	require.NotContains(t, err.Error(), "secret-key")
}

func TestImageURLs(t *testing.T) {
	cases := map[string]struct {
		content string
		want    []string
	}{
		"插畫":   {`<content type="illust"><image><url>a</url></image></content>`, []string{"a"}},
		"單張模型": {`<content type="model"><image><url>a</url></image></content>`, []string{"a"}},
		"漫畫":   {`<content type="manga"><images total="2"><image><url>a</url></image><image><url>b</url></image></images></content>`, []string{"a", "b"}},
		"不重複收": {`<content type="model"><image><url>a</url></image><images><image><url>a</url></image><image><url>b</url></image></images></content>`, []string{"a", "b"}},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			var response Response
			require.NoError(t, xml.Unmarshal([]byte(`<rsp stat="ok">`+tc.content+`</rsp>`), &response))
			require.Equal(t, tc.want, response.imageURLs())
		})
	}
}

// getFrom 讓抓圖程式連到固定回傳 body 的假 TINAMI；跟正式站一樣，失敗也是 HTTP 200
func getFrom(t *testing.T, body string) (any, error) {
	t.Helper()
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write([]byte(`<?xml version="1.0" encoding="utf-8"?>` + body))
	}))
	defer server.Close()
	artwork, err := (&instance{ApiKey: "key", Base: server.URL}).Get("1")
	if artwork == nil {
		return nil, err
	}
	return artwork, err
}
