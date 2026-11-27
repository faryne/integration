package mgstage

import (
	"bytes"
	"errors"
	"strconv"
	"strings"
	"time"

	"github.com/PuerkitoBio/goquery"
)

// ErrProductNotFound 商品頁沒有品番（下架、網址錯誤）
var ErrProductNotFound = errors.New("mgstage product not found")

// Product 商品頁上的作品資料；日期格式跟 DMM 一樣是 yyyy/MM/dd，之後轉成 dmm.DmmVideo 時可以直接用
type Product struct {
	No          string   `json:"no"` // 品番，例如 ABF-012、259LUXU-1234
	Title       string   `json:"title"`
	URL         string   `json:"url"`
	Thumb       string   `json:"thumb"`   // 直式封面 pf_e（約 422×600）
	Package     string   `json:"package"` // 整片外盒 pb_e（約 840×566），對應 DMM 的 pl.jpg
	VodDate     string   `json:"vod_date"`
	PublishDate string   `json:"publish_date,omitempty"`
	Duration    int      `json:"duration"` // 分鐘
	Actresses   []string `json:"actresses"`
	Makers      []string `json:"makers"`
	Labels      []string `json:"labels"`
	Series      []string `json:"series"`
	Directors   []string `json:"directors"`
	Genres      []string `json:"genres"`
	Images      []Image  `json:"images"`
}

// Image 樣品圖：thumb 是 cap_t1 小圖，preview 是 cap_e 大圖（840×472）
type Image struct {
	Thumb   string `json:"thumb"`
	Preview string `json:"preview"`
}

// FetchProduct 抓一部作品的商品頁
func FetchProduct(no string) (Product, error) {
	uri := productURL(no)
	body, err := fetch(uri)
	if err != nil {
		return Product{}, err
	}
	p, err := parseProduct(body)
	p.URL = uri
	return p, err
}

func productURL(no string) string {
	return baseURL + "/product/product_detail/" + no + "/"
}

// parseProduct 解析商品頁：標題在 h1.tag，其他欄位在 div.detail_data 的「th：td」表格
func parseProduct(body []byte) (Product, error) {
	doc, err := goquery.NewDocumentFromReader(bytes.NewReader(body))
	if err != nil {
		return Product{}, err
	}
	p := Product{Title: strings.TrimSpace(doc.Find("h1.tag").First().Text())}
	doc.Find("div.detail_data tr").Each(func(_ int, tr *goquery.Selection) {
		td := tr.Find("td")
		// 有連結的欄位（出演、メーカー、ジャンル…）一格可能有多個值，逐一取連結文字
		links := linkTexts(td)
		text := strings.TrimSpace(td.Text())
		switch strings.TrimSpace(tr.Find("th").Text()) {
		case "出演：":
			p.Actresses = links
		case "メーカー：":
			p.Makers = links
		case "レーベル：":
			p.Labels = links
		case "シリーズ：":
			p.Series = links
		case "監督：":
			p.Directors = links
		case "ジャンル：":
			p.Genres = links
		case "品番：":
			p.No = text
		case "配信開始日：":
			p.VodDate = validDate(text)
		case "商品発売日：":
			p.PublishDate = validDate(text)
		case "収録時間：":
			p.Duration, _ = strconv.Atoi(strings.TrimSuffix(text, "min"))
		}
	})
	if p.No == "" {
		return p, ErrProductNotFound
	}
	// 封面：放大鏡連結是 pb_e（整片外盒），同路徑的 pf_e 是直式封面
	p.Package = doc.Find("a.link_magnify").AttrOr("href", "")
	p.Thumb = strings.Replace(p.Package, "/pb_e_", "/pf_e_", 1)
	doc.Find("a.sample_image").Each(func(_ int, a *goquery.Selection) {
		preview := a.AttrOr("href", "")
		p.Images = append(p.Images, Image{Thumb: strings.Replace(preview, "/cap_e_", "/cap_t1_", 1), Preview: preview})
	})
	return p, nil
}

// linkTexts 取一格裡所有連結的文字（去掉空白、空字串）
func linkTexts(td *goquery.Selection) []string {
	out := []string{}
	td.Find("a").Each(func(_ int, a *goquery.Selection) {
		if s := strings.TrimSpace(a.Text()); s != "" {
			out = append(out, s)
		}
	})
	return out
}

// validDate 只接受 yyyy/MM/dd；沒有日期時 MGStage 會顯示 DVD未発売 之類的文字，一律當成空值
func validDate(s string) string {
	if _, err := time.Parse("2006/01/02", s); err != nil {
		return ""
	}
	return s
}
