package sns

import (
	"fmt"
	"html/template"
	"net/http"
	"slices"
	"strings"

	"faryne.dev/model/entity/nekomaid"
	modelSNS "faryne.dev/model/entity/sns"
	"faryne.dev/model/enum"
	"faryne.dev/service/log"
	nekomaidService "faryne.dev/service/nekomaid"
	"go.uber.org/zap"
)

const (
	// nekomaidOrigin faryne.dev/nekomaid 是同一份內容，canonical 一律以這個網域為準
	nekomaidOrigin     = nekomaidService.Home
	nekomaidPathPrefix = "/nekomaid"
)

var (
	fetchNekomaidDetail = nekomaidService.GetArtworkDetail
	searchNekomaid      = nekomaidService.SearchByRequest
)

// isNekomaidPath 判斷是不是 nekomaid 的頁面：/nekomaid 開頭，或舊分享連結沒有前綴的作品頁、畫師頁
func isNekomaidPath(frontendPath string) bool {
	return frontendPath == nekomaidPathPrefix || strings.HasPrefix(frontendPath, nekomaidPathPrefix+"/") || nekomaidSitePattern.MatchString(frontendPath)
}

// nekomaidPublicPath neko.maid.tw 上的網址：/nekomaid/pixiv/1 → /pixiv/1，/nekomaid 是首頁
func nekomaidPublicPath(frontendPath string) string {
	if publicPath := strings.TrimPrefix(frontendPath, nekomaidPathPrefix); publicPath != "" {
		return publicPath
	}
	return "/"
}

// nekomaidURL 作品頁或畫師頁的完整網址
func nekomaidURL(key nekomaid.ArtworkKey) string {
	return absoluteURL(nekomaidOrigin, nekomaidService.PagePath(key))
}

// RenderNekomaidPage 給搜尋引擎的作品頁、畫師頁。前端是 SPA，原始 HTML 的標題與 canonical 都是首頁的，
// 所以由後端給同樣內容的 HTML。禁抓的回 410、不存在的回 404；status 200 而 html 空字串時請 nginx 照常顯示前端。
// R18 作品也給完整內容（Faryne 決定收錄），用 rating 標明，讓安全搜尋能過濾；
// 只有描繪未成年角色的 R18 作品不收錄（nekomaidService.IsUnlisted）：回 noindex，也不列在別的頁面上
func RenderNekomaidPage(path string) (html string, status int, err error) {
	if html, status, err = RenderNekomaidMissing(path); err != nil || status != http.StatusOK {
		return html, status, err
	}
	frontendPath := normalizeFrontendPath(path)
	matches := nekomaidSitePattern.FindStringSubmatch(frontendPath)
	if matches == nil || matches[2] == "" {
		return "", http.StatusOK, nil
	}
	site, authorID, artworkID := matches[1], matches[2], matches[3]
	var page nekomaidPage
	if artworkID == "" {
		page, err = nekomaidAuthorPage(site, authorID)
	} else {
		page, err = nekomaidArtworkPage(site, authorID, artworkID)
	}
	if err != nil {
		log.Logger().Warn("Load nekomaid page for search engine failed", zap.String("path", frontendPath), zap.Error(err))
		return "", http.StatusOK, nil
	}

	if page.Unlisted {
		meta := nekomaidMeta(http.StatusOK, "", nekomaidDescription)
		meta.Robots = "noindex, nofollow"
		html, err = executeTemplate(meta)
		return html, http.StatusOK, err
	}

	var body strings.Builder
	if err := nekomaidPageTemplate.Execute(&body, page); err != nil {
		return "", 0, err
	}
	meta := nekomaidMeta(http.StatusOK, page.Title, page.Description)
	meta.Canonical = absoluteURL(nekomaidOrigin, nekomaidPublicPath(frontendPath))
	meta.Robots = "index, follow, max-image-preview:large"
	meta.Adult = page.Adult
	meta.Body = template.HTML(body.String())
	html, err = executeTemplate(meta)
	return html, http.StatusOK, err
}

// nekomaidMeta 沒有轉址的頁面共用的欄位
func nekomaidMeta(status int, title, description string) modelSNS.Meta {
	return modelSNS.Meta{
		Status:      status,
		Title:       fullTitleForSite(title, nekomaidSiteName),
		SiteName:    nekomaidSiteName,
		Description: description,
		Canonical:   nekomaidOrigin + "/",
		Image:       absoluteURL(nekomaidOrigin, defaultImagePath),
		Type:        "website",
		SiteURL:     nekomaidOrigin,
		SchemaType:  "WebPage",
	}
}

type nekomaidPage struct {
	Title       string
	Description string
	Adult       bool
	Unlisted    bool
	Image       string
	Author      *nekomaidPageLink
	Tags        []string
	ListTitle   string
	Artworks    []nekomaidPageLink
}

type nekomaidPageLink struct {
	Title string
	URL   string
	Image string
}

func nekomaidArtworkPage(site, authorID, artworkID string) (nekomaidPage, error) {
	detail, err := fetchNekomaidDetail(site, authorID, artworkID, 0, "")
	if err != nil {
		return nekomaidPage{}, err
	}
	artwork := detail.Artwork
	if nekomaidService.IsUnlisted(artwork.IsR18, artwork.Title, artwork.Tags) {
		return nekomaidPage{Unlisted: true}, nil
	}
	recommendations := detail.Recommendations
	if !artwork.IsR18 {
		// 全年齡作品的頁面標成全年齡，不能列出 R18 的相關作品
		recommendations = slices.DeleteFunc(slices.Clone(recommendations), func(row nekomaid.ArtworkSearchClearRow) bool { return row.IsR18 })
	}
	authorName := nekomaidAuthorLabel(detail.Author, authorID)
	link := nekomaidArtworkLink(artwork)
	return nekomaidPage{
		Title:       link.Title,
		Description: nekomaidArtworkDescription(link.Title, authorName, site, artwork.Tags, artwork.PhotosCnt),
		Adult:       artwork.IsR18,
		Image:       link.Image,
		Author:      &nekomaidPageLink{Title: authorName, URL: nekomaidURL(nekomaid.ArtworkKey{Site: enum.NekomaidSite(site), AuthorId: authorID})},
		Tags:        artwork.Tags,
		ListTitle:   "相關作品",
		Artworks:    nekomaidArtworkLinks(recommendations),
	}, nil
}

func nekomaidAuthorPage(site, authorID string) (nekomaidPage, error) {
	result, err := searchNekomaid(nekomaidService.SearchRequest{Site: site, AuthorId: authorID})
	if err != nil {
		return nekomaidPage{}, err
	}
	authorName := nekomaidAuthorLabel(result.Data.Author, authorID)
	page := nekomaidPage{
		Title:       authorName + " 的作品",
		Description: fmt.Sprintf("%s 在 %s 的作品，共收錄 %d 件。", authorName, nekomaidSiteLabel(site), result.Total),
		ListTitle:   "最新作品",
		Artworks:    nekomaidArtworkLinks(result.Data.Items),
	}
	for _, artwork := range result.Data.Items {
		page.Adult = page.Adult || artwork.IsR18
	}
	return page, nil
}

func nekomaidAuthorLabel(author *nekomaid.ArtworkAuthor, authorID string) string {
	if author != nil && strings.TrimSpace(author.Nickname) != "" {
		return strings.TrimSpace(author.Nickname)
	}
	return "作者 " + authorID
}

func nekomaidArtworkLinks(artworks []nekomaid.ArtworkSearchClearRow) []nekomaidPageLink {
	links := make([]nekomaidPageLink, 0, len(artworks))
	for _, artwork := range artworks {
		if nekomaidService.IsUnlisted(artwork.IsR18, artwork.Title, artwork.Tags) {
			continue
		}
		links = append(links, nekomaidArtworkLink(artwork))
	}
	return links
}

func nekomaidArtworkLink(artwork nekomaid.ArtworkSearchClearRow) nekomaidPageLink {
	title := strings.TrimSpace(artwork.Title)
	if title == "" {
		title = artwork.ArtworkId
	}
	image := artwork.Thumb480
	if image == "" {
		image = artwork.Thumb
	}
	return nekomaidPageLink{
		Title: title,
		URL: nekomaidURL(nekomaid.ArtworkKey{
			Site: enum.NekomaidSite(strings.ToLower(artwork.From)), AuthorId: artwork.AuthorId, ArtworkId: artwork.ArtworkId,
		}),
		// 舊作品的縮圖網址還是 http
		Image: strings.Replace(image, "http://", "https://", 1),
	}
}

var nekomaidPageTemplate = template.Must(template.New("nekomaid-page").Parse(`
    {{- if .Image }}
    <p><img src="{{ .Image }}" alt="{{ .Title }}"></p>
    {{- end }}
    {{- with .Author }}
    <p>作者：<a href="{{ .URL }}">{{ .Title }}</a></p>
    {{- end }}
    {{- if .Tags }}
    <ul>{{ range .Tags }}<li>{{ . }}</li>{{ end }}</ul>
    {{- end }}
    {{- if .Artworks }}
    <h2>{{ .ListTitle }}</h2>
    <ul>
      {{- range .Artworks }}
      <li><a href="{{ .URL }}">{{ if .Image }}<img src="{{ .Image }}" alt="{{ .Title }}" loading="lazy"> {{ end }}{{ .Title }}</a></li>
      {{- end }}
    </ul>
    {{- end }}
    <p><a href="` + nekomaidOrigin + `/">難以名狀的抓圖器</a></p>`))
