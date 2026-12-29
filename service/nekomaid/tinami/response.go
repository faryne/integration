package tinami

import (
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"slices"
	"strings"
)

// TINAMI 即使失敗也回 HTTP 200，結果寫在 <rsp stat="...">；見 https://www.tinami.com/api/
const (
	statOK               = "ok"
	statUserOnly         = "user_only"
	statBookmarkUserOnly = "bookmark_user_only"
)

var (
	// ErrUserOnly 作品只開放給 TINAMI 的登入使用者，沒有 auth_key 拿不到資料
	ErrUserOnly = errors.New("這件 TINAMI 作品僅限登錄使用者觀看，無法抓取")
	// ErrBookmarkUserOnly 作品只開放給把畫師加入最愛的使用者
	ErrBookmarkUserOnly = errors.New("這件 TINAMI 作品僅限將畫師加入最愛的使用者觀看，無法抓取")
	// ErrEmptyArtwork 回應成功，但缺少畫師或圖片（例如小說），存起來會變成空白作品
	ErrEmptyArtwork = errors.New("TINAMI 沒有回傳這件作品的畫師或圖片，無法抓取")
)

// checkResponse 確認 TINAMI 真的有回傳作品，避免把錯誤回應存成沒有標題和圖片的空白作品
func checkResponse(response *Response) error {
	switch response.Stat {
	case statOK:
	case statUserOnly:
		return ErrUserOnly
	case statBookmarkUserOnly:
		return ErrBookmarkUserOnly
	default:
		return fmt.Errorf("TINAMI 回傳錯誤（%s）：%s", response.Stat, strings.TrimSpace(response.Err.Msg))
	}
	if response.Content.Creator.Id == 0 || len(response.imageURLs()) == 0 {
		return ErrEmptyArtwork
	}
	return nil
}

// imageURLs 作品的圖片網址：單張放在 image，多張（漫畫、多圖模型）放在 images；小說兩者都沒有
func (r *Response) imageURLs() []string {
	images := append([]image{r.Content.Image}, r.Content.Images.Items...)
	urls := make([]string, 0, len(images))
	for _, img := range images {
		// 同時有 image 與 images 時可能是同一張，不重複收
		if img.Url != "" && !slices.Contains(urls, img.Url) {
			urls = append(urls, img.Url)
		}
	}
	return urls
}

// httpGet 連線失敗時的錯誤會帶完整網址，而抓圖 API 會把錯誤原文回給使用者；拿掉網址，避免 api_key 外流
func httpGet(u string) (*http.Response, error) {
	resp, err := http.Get(u)
	if urlErr, ok := errors.AsType[*url.Error](err); ok {
		return nil, fmt.Errorf("連線 TINAMI 失敗：%w", urlErr.Err)
	}
	return resp, err
}
