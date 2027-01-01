package sns

import (
	"context"
	"encoding/xml"
	"fmt"
	"strings"
	"sync"
	"time"

	"faryne.dev/model/entity/nekomaid"
	nekomaidService "faryne.dev/service/nekomaid"
)

// neko.maid.tw 的 robots.txt／sitemap：跟 SteamLoom 一樣由 nginx 轉來後端產生（見 sitemap.go）

const nekomaidSitemapTTL = time.Hour

var listNekomaidArtworks = nekomaidService.SitemapArtworks

// NekomaidRobotsTxt 作品頁、畫師頁由後端直接給內容（nekomaid_page.go），不用讀 API。
// 首頁的作品列表要讀 API 才顯示得出來，所以只對搜尋引擎開放作品 API
func NekomaidRobotsTxt() string {
	return strings.Join([]string{
		"User-agent: Googlebot",
		"User-agent: bingbot",
		"Allow: /api/nekomaid",
		"Disallow: /api/",
		"",
		"User-agent: *",
		"Allow: /",
		"Disallow: /api/",
		"",
		"Sitemap: " + nekomaidOrigin + "/sitemap.xml",
		"",
	}, "\n")
}

// nekomaidSitemaps 產生好的 sitemap 檔；約 10 MB，放在記憶體裡一小時。
// 鎖住整個產生過程，同時來的請求只會查一次 ES
var nekomaidSitemaps struct {
	sync.Mutex
	files     map[string]string
	createdAt time.Time
}

// NekomaidSitemapXML name 是 sitemap.xml（索引）或 sitemap-1.xml 起的分檔；沒有這個檔時回空字串
func NekomaidSitemapXML(name string) (string, error) {
	nekomaidSitemaps.Lock()
	defer nekomaidSitemaps.Unlock()
	if nekomaidSitemaps.files == nil || time.Since(nekomaidSitemaps.createdAt) > nekomaidSitemapTTL {
		ctx, cancel := context.WithTimeout(context.Background(), 50*time.Second)
		defer cancel()
		artworks, err := listNekomaidArtworks(ctx)
		if err != nil {
			return "", err
		}
		files, err := buildNekomaidSitemaps(artworks, sitemapMaxURLs)
		if err != nil {
			return "", err
		}
		nekomaidSitemaps.files, nekomaidSitemaps.createdAt = files, time.Now()
	}
	return nekomaidSitemaps.files[name], nil
}

type sitemapIndex struct {
	XMLName  xml.Name     `xml:"sitemapindex"`
	XMLNS    string       `xml:"xmlns,attr"`
	Sitemaps []sitemapURL `xml:"sitemap"`
}

// buildNekomaidSitemaps 首頁、抓圖工具頁、作品頁、畫師頁，每檔最多 maxURLs 個網址。
// 沒有 lastmod：ES 只有作品在來源站的發佈時間，不是這個頁面的更新時間
func buildNekomaidSitemaps(artworks []nekomaid.ArtworkKey, maxURLs int) (map[string]string, error) {
	urls := []sitemapURL{{Loc: nekomaidOrigin + "/"}, {Loc: nekomaidOrigin + "/tools"}}
	add := func(key nekomaid.ArtworkKey) {
		urls = append(urls, sitemapURL{Loc: nekomaidURL(key)})
	}
	authors := map[nekomaid.ArtworkKey]bool{}
	for _, artwork := range artworks {
		add(artwork)
		if author := (nekomaid.ArtworkKey{Site: artwork.Site, AuthorId: artwork.AuthorId}); !authors[author] {
			authors[author] = true
			add(author)
		}
	}

	files := map[string]string{}
	index := sitemapIndex{XMLNS: sitemapXMLNS}
	for start := 0; start < len(urls); start += maxURLs {
		name := fmt.Sprintf("sitemap-%d.xml", len(index.Sitemaps)+1)
		body, err := marshalSitemap(sitemapURLSet{XMLNS: sitemapXMLNS, URLs: urls[start:min(start+maxURLs, len(urls))]})
		if err != nil {
			return nil, err
		}
		files[name] = body
		index.Sitemaps = append(index.Sitemaps, sitemapURL{Loc: nekomaidOrigin + "/" + name})
	}
	body, err := marshalSitemap(index)
	if err != nil {
		return nil, err
	}
	files["sitemap.xml"] = body
	return files, nil
}
