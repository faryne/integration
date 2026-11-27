package mgstage

import (
	"bytes"
	"cmp"
	"fmt"
	"net/url"
	"strings"
	"time"

	"github.com/PuerkitoBio/goquery"
)

// SearchPageSize 清單每頁筆數（MGStage 支援的最大值）；一天新作約 100 部，通常一頁就抓完
const SearchPageSize = 120

// Tokyo MGStage 的日期以日本時間為準；EC2 時區不一定是 JST，「今天」要用東京時間算
var Tokyo = time.FixedZone("JST", 9*60*60)

// SearchByRange 依配信開始日區間（YYYY-MM-DD，含頭尾）列出品番，新到舊排序。
// from 沒帶就是今天（東京時間）；to 沒帶就等於 from。page 從 1 開始，回傳空陣列代表沒有下一頁
func SearchByRange(from, to string, page int) ([]string, error) {
	uri, err := searchURL(from, to, page)
	if err != nil {
		return nil, err
	}
	body, err := fetch(uri)
	if err != nil {
		return nil, err
	}
	return parseSearch(body)
}

func searchURL(from, to string, page int) (string, error) {
	if from == "" {
		from = time.Now().In(Tokyo).Format(time.DateOnly)
	}
	to = cmp.Or(to, from)
	for _, d := range []string{from, to} {
		if _, err := time.Parse(time.DateOnly, d); err != nil {
			return "", fmt.Errorf("invalid date %q: %w", d, err)
		}
	}
	q := url.Values{}
	q.Set("search_word", "")
	// MGStage 的日期格式是 2026.11.27-2026.11.27
	q.Set("sale_start_range", strings.ReplaceAll(from, "-", ".")+"-"+strings.ReplaceAll(to, "-", "."))
	return listURL(q, page), nil
}

// SearchReservation 列出預約中（配信開始日在未來）的品番，新到舊排序；page 從 1 開始，回傳空陣列代表沒有下一頁。
// sale_start_range 查未來日期一律 0 筆，預約作品只能從 range=reservation 這個清單拿
func SearchReservation(page int) ([]string, error) {
	body, err := fetch(listURL(url.Values{"range": {"reservation"}}, page))
	if err != nil {
		return nil, err
	}
	return parseSearch(body)
}

// listURL 清單頁共用參數：新到舊、每頁 SearchPageSize 筆
func listURL(q url.Values, page int) string {
	q.Set("sort", "new")
	q.Set("list_cnt", fmt.Sprint(SearchPageSize))
	q.Set("type", "top")
	q.Set("page", fmt.Sprint(page))
	return baseURL + "/search/cSearch.php?" + q.Encode()
}

// parseSearch 從清單頁取出每部作品的品番（商品頁網址 /product/product_detail/<品番>/ 的最後一段）
func parseSearch(body []byte) ([]string, error) {
	doc, err := goquery.NewDocumentFromReader(bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	ids := []string{}
	doc.Find("li.product_list_item h5 a").Each(func(_ int, a *goquery.Selection) {
		if id := productIDFromHref(a.AttrOr("href", "")); id != "" {
			ids = append(ids, id)
		}
	})
	return ids, nil
}

func productIDFromHref(href string) string {
	const prefix = "/product/product_detail/"
	if !strings.HasPrefix(href, prefix) {
		return ""
	}
	return strings.Trim(strings.TrimPrefix(href, prefix), "/")
}
