package sns

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	modelSNS "faryne.dev/model/entity/sns"
	"faryne.dev/service/nccc"
)

func TestBuildMetaStaticRoute(t *testing.T) {
	meta := BuildMeta(modelSNS.RenderRequest{Path: "data/rates", Query: "base=TWD"})

	if !strings.Contains(meta.Title, "匯率") {
		t.Fatalf("expected rates title, got %q", meta.Title)
	}
	if meta.Canonical != "https://faryne.dev/data/rates?base=TWD" {
		t.Fatalf("unexpected canonical: %s", meta.Canonical)
	}
	if meta.RedirectURL != meta.Canonical {
		t.Fatalf("redirect URL should match canonical")
	}
}

func TestBuildMetaStripsTrackingQuery(t *testing.T) {
	meta := BuildMeta(modelSNS.RenderRequest{
		Path:  "data/etf/twse/0050",
		Query: "category=BOND&strategy=high-win-rate&fbclid=abc&utm_source=facebook&fbc_id=def&twclid=x&li_fat_id=y&ttclid=z&msclkid=m",
	})

	expectedCanonical := "https://faryne.dev/data/etf/twse/0050?category=BOND&strategy=high-win-rate"

	if meta.Canonical != expectedCanonical {
		t.Fatalf("unexpected canonical: %s", meta.Canonical)
	}
	if meta.RedirectURL != expectedCanonical {
		t.Fatalf("unexpected redirect URL: %s", meta.RedirectURL)
	}
}

func TestStripTrackingQueryKeepsUnknownBusinessParams(t *testing.T) {
	cleanQuery := stripTrackingQuery("ref=business&source=facebook&share_id=abc&code=0050")

	if cleanQuery != "code=0050&ref=business" {
		t.Fatalf("unexpected clean query: %s", cleanQuery)
	}
}

func TestBuildMetaRouteCanOverrideImage(t *testing.T) {
	originalCollection := pathCollection
	pathCollection = []pathMeta{
		{Path: "/custom-image", Title: "Custom Image", Description: "Custom image route.", Image: "/custom-og.jpg"},
	}
	defer func() {
		pathCollection = originalCollection
	}()

	meta := BuildMeta(modelSNS.RenderRequest{Path: "custom-image"})

	if meta.Image != "https://faryne.dev/custom-og.jpg" {
		t.Fatalf("unexpected image: %s", meta.Image)
	}
}

func TestAbsoluteURLKeepsAbsoluteImageURL(t *testing.T) {
	got := absoluteURL("https://faryne.dev", "https://cdn.example.com/og.jpg")

	if got != "https://cdn.example.com/og.jpg" {
		t.Fatalf("unexpected absolute URL: %s", got)
	}
}

func TestBuildMetaRejectsAbsolutePath(t *testing.T) {
	meta := BuildMeta(modelSNS.RenderRequest{Path: "https://evil.example/path"})

	if meta.Canonical != "https://faryne.dev/" {
		t.Fatalf("unexpected canonical: %s", meta.Canonical)
	}
}

func TestBuildMetaDynamicETFRoute(t *testing.T) {
	meta := BuildMeta(modelSNS.RenderRequest{Path: "data/etf/twse/0050"})

	if !strings.Contains(meta.Title, "0050") {
		t.Fatalf("expected ETF code in title, got %q", meta.Title)
	}
	if !strings.Contains(meta.Description, "0050") {
		t.Fatalf("expected ETF code in description, got %q", meta.Description)
	}
}

func TestBuildMetaNCCCRoute(t *testing.T) {
	meta := BuildMeta(modelSNS.RenderRequest{Path: "data/nccc"})
	origin := frontendOrigin()

	if !strings.Contains(meta.Title, "NCCC 信用卡消費資料") {
		t.Fatalf("expected NCCC title, got %q", meta.Title)
	}
	if meta.Canonical != origin+"/data/nccc" {
		t.Fatalf("unexpected canonical: %s", meta.Canonical)
	}
}

func TestBuildMetaDynamicNCCCRoute(t *testing.T) {
	indexes := nccc.ListIndexes()
	if len(indexes) == 0 {
		t.Fatal("expected fallback NCCC indexes")
	}

	meta := BuildMeta(modelSNS.RenderRequest{
		Path:  "data/nccc/" + indexes[0].Token,
		Query: "yearMonths=113%E5%B9%B401%E6%9C%88&f=abc&fbclid=tracking",
	})

	if !strings.Contains(meta.Title, indexes[0].Text) {
		t.Fatalf("expected NCCC index text in title, got %q", meta.Title)
	}
	if !strings.Contains(meta.Description, indexes[0].Text) {
		t.Fatalf("expected NCCC index text in description, got %q", meta.Description)
	}
	origin := frontendOrigin()
	expectedCanonical := origin + "/data/nccc/" + indexes[0].Token + "?f=abc&yearMonths=113%E5%B9%B401%E6%9C%88"
	if meta.Canonical != expectedCanonical {
		t.Fatalf("unexpected canonical: %s", meta.Canonical)
	}
}

func TestBuildMetaNekomaidRouteUsesProjectSiteName(t *testing.T) {
	meta := BuildMeta(modelSNS.RenderRequest{Path: "nekomaid"})

	if meta.Title != "難以名狀的抓圖器" {
		t.Fatalf("unexpected title: %s", meta.Title)
	}
	if meta.SiteName != "難以名狀的抓圖器" {
		t.Fatalf("unexpected site name: %s", meta.SiteName)
	}
	if !strings.Contains(meta.Description, "Pixiv") {
		t.Fatalf("expected nekomaid description, got %q", meta.Description)
	}
}

func TestBuildMetaNekomaidPrefixRoute(t *testing.T) {
	meta := BuildMeta(modelSNS.RenderRequest{Path: "nekomaid/pixiv/123/456"})

	if meta.Title != "難以名狀的抓圖器" {
		t.Fatalf("unexpected title: %s", meta.Title)
	}
	if meta.Canonical != "https://faryne.dev/nekomaid/pixiv/123/456" {
		t.Fatalf("unexpected canonical: %s", meta.Canonical)
	}
}

func TestBuildMetaLegacyNekomaidSiteRoute(t *testing.T) {
	meta := BuildMeta(modelSNS.RenderRequest{Path: "pixiv"})

	if meta.Title != "難以名狀的抓圖器" {
		t.Fatalf("unexpected title: %s", meta.Title)
	}
	if meta.Canonical != "https://faryne.dev/nekomaid/pixiv" {
		t.Fatalf("unexpected canonical: %s", meta.Canonical)
	}
	if meta.RedirectURL != meta.Canonical {
		t.Fatalf("unexpected redirect URL: %s", meta.RedirectURL)
	}
}

func TestBuildMetaLegacyNekomaidAuthorRoute(t *testing.T) {
	meta := BuildMeta(modelSNS.RenderRequest{Path: "pixiv/123"})

	if meta.Canonical != "https://faryne.dev/nekomaid/pixiv/123" {
		t.Fatalf("unexpected canonical: %s", meta.Canonical)
	}
}

func TestBuildMetaLegacyNekomaidArtworkRoute(t *testing.T) {
	meta := BuildMeta(modelSNS.RenderRequest{Path: "pixiv/123/456"})

	if meta.Canonical != "https://faryne.dev/nekomaid/pixiv/123/456" {
		t.Fatalf("unexpected canonical: %s", meta.Canonical)
	}
}

func TestBuildMetaNekomaidArtworkRouteUsesFetchedContent(t *testing.T) {
	originalFetch := fetchNekomaidArtworkMeta
	fetchNekomaidArtworkMeta = func(site string, authorID string, artworkID string) (nekomaidArtworkMeta, string, bool) {
		if site != "pixiv" || authorID != "123" || artworkID != "456" {
			t.Fatalf("unexpected fetch args: %s %s %s", site, authorID, artworkID)
		}
		return nekomaidArtworkMeta{
			Title: "測試作品",
			Tags:  []string{"tag1", "tag2"},
			Thumb: "https://cdn.example.com/thumb.jpg",
			Photos: []struct {
				URL string `json:"url"`
			}{
				{URL: "https://cdn.example.com/1.jpg"},
				{URL: "https://cdn.example.com/2.jpg"},
			},
		}, "測試作者", true
	}
	defer func() {
		fetchNekomaidArtworkMeta = originalFetch
	}()

	meta := BuildMeta(modelSNS.RenderRequest{Path: "nekomaid/pixiv/123/456"})

	if meta.Title != "測試作品 | 難以名狀的抓圖器" {
		t.Fatalf("unexpected title: %s", meta.Title)
	}
	if !strings.Contains(meta.Description, "測試作者") || !strings.Contains(meta.Description, "共 2 張圖片") {
		t.Fatalf("unexpected description: %s", meta.Description)
	}
	if meta.Image != "https://cdn.example.com/thumb.jpg" {
		t.Fatalf("unexpected image: %s", meta.Image)
	}
}

func TestBuildMetaLegacyNekomaidArtworkRouteUsesFetchedContent(t *testing.T) {
	originalFetch := fetchNekomaidArtworkMeta
	fetchNekomaidArtworkMeta = func(site string, authorID string, artworkID string) (nekomaidArtworkMeta, string, bool) {
		return nekomaidArtworkMeta{Title: "Legacy Title"}, "", true
	}
	defer func() {
		fetchNekomaidArtworkMeta = originalFetch
	}()

	meta := BuildMeta(modelSNS.RenderRequest{Path: "pixiv/123/456"})

	if meta.Title != "Legacy Title | 難以名狀的抓圖器" {
		t.Fatalf("unexpected title: %s", meta.Title)
	}
	if meta.Canonical != "https://faryne.dev/nekomaid/pixiv/123/456" {
		t.Fatalf("unexpected canonical: %s", meta.Canonical)
	}
}

func TestBuildMetaNekomaidR18ArtworkKeepsDefaultImage(t *testing.T) {
	originalFetch := fetchNekomaidArtworkMeta
	fetchNekomaidArtworkMeta = func(site string, authorID string, artworkID string) (nekomaidArtworkMeta, string, bool) {
		return nekomaidArtworkMeta{
			Title: "R18作品",
			Thumb: "https://cdn.example.com/r18.jpg",
			R18:   true,
		}, "", true
	}
	defer func() {
		fetchNekomaidArtworkMeta = originalFetch
	}()

	meta := BuildMeta(modelSNS.RenderRequest{Path: "nekomaid/pixiv/123/456"})

	if meta.Image != "https://faryne.dev/faryne-icon-1024.jpg" {
		t.Fatalf("unexpected image for r18 artwork: %s", meta.Image)
	}
}

func TestRenderHTMLNekomaidSiteName(t *testing.T) {
	html, _, err := RenderHTML(modelSNS.RenderRequest{Path: "nekomaid"})
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(html, `og:site_name" content="難以名狀的抓圖器"`) {
		t.Fatalf("html should include nekomaid site name: %s", html)
	}
}

func TestRenderHTMLEscapesContent(t *testing.T) {
	html, _, err := RenderHTML(modelSNS.RenderRequest{Path: "data/tw-stats/<script>"})
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(html, "<script>alert") {
		t.Fatalf("html should escape path-derived content")
	}
	if !strings.Contains(html, "og:title") {
		t.Fatalf("html should include social meta tags")
	}
}

func TestRenderHTMLRedirectScriptUsesAbsoluteURL(t *testing.T) {
	html, _, err := RenderHTML(modelSNS.RenderRequest{Path: "data/etf/twse/00961"})
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(html, `location.replace("https://faryne.dev/data/etf/twse/00961")`) {
		t.Fatalf("redirect script should use the canonical URL as a JS string, got: %s", html)
	}
	if strings.Contains(html, "%22https://") || strings.Contains(html, "&#34;https://") {
		t.Fatalf("redirect script must not encode quotes into the URL")
	}
}

// 舊的 og:url 指向 /sns/...，平台照它重抓（含已經快取的舊預覽）時 nginx 會再補一層 sns，@ 也可能被編碼成 %40，都要還原成同一個前端路徑
func TestNormalizeFrontendPath(t *testing.T) {
	cases := map[string]string{
		"data/rates":                          "/data/rates",
		"sns/data/rates":                      "/data/rates",
		"/sns/sns/data/rates":                 "/data/rates",
		"sns":                                 "/",
		"data/vtubers/%40moricalliope":        "/data/vtubers/@moricalliope",
		"sns/data/vtubers/%40moricalliope":    "/data/vtubers/@moricalliope",
		"snsfoo/bar":                          "/snsfoo/bar",
		"%2F%2Fevil.example.com":              "/",
		"data/vtubers/@a/videos/../../../etc": "/data/etc",
	}
	for input, want := range cases {
		if got := normalizeFrontendPath(input); got != want {
			t.Errorf("normalizeFrontendPath(%q) = %q, want %q", input, got, want)
		}
	}
}

func TestBuildMetaRefetchViaOpenGraphURL(t *testing.T) {
	meta := BuildMeta(modelSNS.RenderRequest{Path: "sns/data/rates"})
	if !strings.Contains(meta.Title, "匯率") {
		t.Fatalf("refetch through og:url should keep page meta, got %q", meta.Title)
	}
	if meta.Canonical != frontendOrigin()+"/data/rates" {
		t.Fatalf("canonical (og:url) should point to the real page, got %s", meta.Canonical)
	}
}

// 抓圖工具頁有自己的標題，不能落到 /nekomaid 的通用卡
func TestBuildMetaNekomaidTools(t *testing.T) {
	for _, path := range []string{"nekomaid/tools", "nekomaid/tools/app"} {
		meta := BuildMeta(modelSNS.RenderRequest{Path: path})
		if meta.Title != "抓圖工具 | "+nekomaidSiteName || meta.Description != nekomaidToolsDescription {
			t.Fatalf("%s: got %q, %q", path, meta.Title, meta.Description)
		}
	}
}

// 舊的 TINAMI 網址帶 ti 前綴，canonical 與轉址都要指向只有數字的網址
func TestBuildMetaTinamiArtworkDropsPrefix(t *testing.T) {
	originalFetch := fetchNekomaidArtworkMeta
	fetchNekomaidArtworkMeta = func(string, string, string) (nekomaidArtworkMeta, string, bool) {
		return nekomaidArtworkMeta{}, "", false
	}
	t.Cleanup(func() { fetchNekomaidArtworkMeta = originalFetch })

	const want = "https://faryne.dev/nekomaid/tinami/8790/1197932"
	for _, path := range []string{"tinami/8790/ti1197932", "nekomaid/tinami/8790/ti1197932", "nekomaid/tinami/8790/1197932"} {
		meta := BuildMeta(modelSNS.RenderRequest{Path: path})
		if meta.Canonical != want || meta.RedirectURL != want {
			t.Fatalf("%s: canonical %q, redirect %q, want %q", path, meta.Canonical, meta.RedirectURL, want)
		}
	}
}

// 作品 API 的內容包在 data 裡；讀錯層會讓分享預覽退回通用標題
func TestFetchNekomaidArtworkMetaReadsAPIResponse(t *testing.T) {
	body := `{"code":200,"cost_time":0.1,"data":{"artwork":{"artwork_id":"ti456","author_id":"123","from":"tinami","is_r18":false,"photos":[{"url":"https://cdn.example.com/1.png"}],"tags":["サンタ服"],"thumb":"https://cdn.example.com/thumb.png","thumb_480":"https://cdn.example.com/thumb480.jpg","title":"Christmas Cake"},"author":{"site":"tinami","author_id":"123","nickname":"測試作者"},"recommendations":[{"artwork_id":"ti789","title":"別的作品"}]}}`
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/tinami/123/456" {
			http.NotFound(w, r)
			return
		}
		_, _ = w.Write([]byte(body))
	}))
	defer server.Close()
	originalBase := nekomaidAPIBase
	nekomaidAPIBase = server.URL
	defer func() { nekomaidAPIBase = originalBase }()

	meta := BuildMeta(modelSNS.RenderRequest{Path: "tinami/123/ti456"})
	if meta.Title != "Christmas Cake | 難以名狀的抓圖器" {
		t.Fatalf("unexpected title: %s", meta.Title)
	}
	if !strings.Contains(meta.Description, "作者：測試作者") || !strings.Contains(meta.Description, "サンタ服") {
		t.Fatalf("unexpected description: %s", meta.Description)
	}
	if meta.Image != "https://cdn.example.com/thumb480.jpg" {
		t.Fatalf("unexpected image: %s", meta.Image)
	}

	// 找不到作品時用通用標題
	if meta := BuildMeta(modelSNS.RenderRequest{Path: "tinami/123/999"}); meta.Title != "難以名狀的抓圖器" {
		t.Fatalf("unexpected title for missing artwork: %s", meta.Title)
	}
}
