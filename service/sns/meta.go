package sns

import (
	"encoding/json"
	"fmt"
	"html/template"
	"net/http"
	"net/url"
	"path"
	"regexp"
	"strings"
	"time"

	"faryne.dev/config"
	modelSNS "faryne.dev/model/entity/sns"
	"faryne.dev/model/enum"
	"faryne.dev/service/client"
	"faryne.dev/service/nccc"
	"faryne.dev/service/twse"
)

const (
	siteName            = "Faryne 的實驗室 by faryne.dev"
	nekomaidSiteName    = "難以名狀的抓圖器"
	steamloomSiteName   = "SteamLoom"
	defaultFrontendURL  = "https://faryne.dev"
	steamloomOrigin     = "https://steamloom.works"
	defaultDescription  = "Faryne 的個人實驗室，整理開放資料、ETF 與匯率工具、爬蟲工具、Threads 截圖工具，以及一些 side project。"
	nekomaidDescription = "搜尋與瀏覽難以名狀的抓圖器收錄的 Pixiv、Niconico 靜畫與 TINAMI 作品索引。"
	// 跟前端 static_site/src/pages/nekomaid/Tools.tsx 同一句
	nekomaidToolsDescription = "手機用 Android App，電腦用瀏覽器 userscript，在 Pixiv、Niconico 靜畫與 TINAMI 看到喜歡的作品就能直接抓圖。"
	// steamloomDescription、nekomaidDescription 跟前端 static_site/src/data/siteBranding.ts 同一句，改的時候兩邊一起改
	steamloomDescription = "SteamLoom 是故事創作與發表平台：閱讀公開連載與親友分享的作品，也能用你習慣的 AI 透過 MCP 一起寫故事。"
	defaultImagePath     = "/faryne-icon-1024.jpg"
	// storytellerPathPrefix 是 faryne.dev 上巢狀模式的路徑前綴；steamloom.works 是獨立站，
	// 同樣的 work 頁面在該網域是直接掛在根路徑，所以組 canonical/OG url 時要把這段去掉。
	storytellerPathPrefix = "/storyteller"
)

type pathMeta struct {
	Path        string
	Pattern     *regexp.Regexp
	Title       string
	SiteName    string
	Description string
	Image       string
	Prefix      bool
	Apply       func(meta *modelSNS.Meta, matches []string)
}

// nekomaidArtworkAPIResponse 作品 API 的回應；標準格式把內容包在 data 裡
type nekomaidArtworkAPIResponse struct {
	Data struct {
		Artwork nekomaidArtworkMeta `json:"artwork"`
		Author  struct {
			Nickname string `json:"nickname"`
		} `json:"author"`
	} `json:"data"`
}

type nekomaidArtworkMeta struct {
	Site      string   `json:"site"`
	From      string   `json:"from"`
	AuthorID  any      `json:"author_id"`
	ArtworkID string   `json:"artwork_id"`
	Title     string   `json:"title"`
	Tags      []string `json:"tags"`
	Thumb     string   `json:"thumb"`
	Thumb480  string   `json:"thumb_480"`
	IsR18     any      `json:"is_r18"`
	R18       bool     `json:"r18"`
	Photos    []struct {
		URL string `json:"url"`
	} `json:"photos"`
}

// nekomaidAPIBase 作品 API；測試時換成假的伺服器
var nekomaidAPIBase = "https://faryne.dev/api/nekomaid"

var fetchNekomaidArtworkMeta = fetchNekomaidArtworkMetaFromAPI

var pathCollection = []pathMeta{
	// SteamLoom：分享連結要排在 work/:project 前面，不然 share 會被當成專案路徑
	{Pattern: storytellerSharePattern, Title: steamloomSiteName, Description: steamloomDescription, Apply: applyStorytellerWorkMeta},
	{Pattern: storytellerWorkPattern, Title: steamloomSiteName, Description: steamloomDescription, Apply: applyStorytellerWorkMeta},
	{Pattern: storytellerUserPattern, Title: steamloomSiteName, Description: steamloomDescription, Apply: applyStorytellerAuthorMeta},
	// 後台（工作台、OAuth 授權）跟私人作品一樣視為「不存在」：404、不查 DB、不帶作品資訊
	{Pattern: storytellerBackstagePattern, Title: steamloomSiteName, Description: steamloomDescription, Apply: applyStorytellerBackstageMeta},
	// MCP、搜尋是公開頁面但不收錄：通用卡＋noindex。兩組合起來對應 robots.txt 的 Disallow 清單（sitemap.go）
	{Pattern: storytellerNoindexPattern, Title: steamloomSiteName, Description: steamloomDescription, Apply: applyStorytellerNoindexMeta},
	{
		Pattern:     regexp.MustCompile(`^/(pixiv|nico|tinami)(?:/([^/]+))?(?:/([^/]+))?$`),
		Title:       nekomaidSiteName,
		SiteName:    nekomaidSiteName,
		Description: nekomaidDescription,
		Apply:       applyLegacyNekomaidMeta,
	},
	{
		Pattern:     regexp.MustCompile(`^/nekomaid/(pixiv|nico|tinami)/([^/]+)/([^/]+)$`),
		Title:       nekomaidSiteName,
		SiteName:    nekomaidSiteName,
		Description: nekomaidDescription,
		Apply:       applyNekomaidArtworkMetaFromMatches,
	},
	{
		Pattern:     regexp.MustCompile(`^/data/etf/twse/([0-9A-Za-z_-]+)$`),
		Title:       "ETF 投資導航",
		Description: "整理台股 ETF 除息、填息與歷史統計資料的投資輔助工具。",
		Apply: func(meta *modelSNS.Meta, matches []string) {
			applyTwseETFMeta(meta, strings.ToUpper(matches[1]))
		},
	},
	{
		Pattern:     regexp.MustCompile(`^/data/nccc(?:/([^/]+))?$`),
		Title:       "NCCC 信用卡消費資料",
		Description: "查詢 NCCC 信用卡公開資料，依資料集、年月、地區與欄位條件篩選消費統計。",
		Apply:       applyNCCCMeta,
	},
	{Pattern: vtuberVideoPattern, Title: vtuberTitle, Description: vtuberDescription, Apply: applyVtuberVideoMeta},
	{Pattern: vtuberWallPattern, Title: vtuberWallTitle, Description: vtuberWallDescription},
	{Pattern: vtuberTalentPattern, Title: vtuberTitle, Description: vtuberDescription, Apply: applyVtuberTalentMeta},
	// 影片詳細頁要排在 /av/video 的 Prefix 通用卡前面
	{Pattern: avVideoPattern, Title: avVideoSection, Description: "以番號、標籤、演員與片名搜尋影片資料的整理工具。", Apply: applyAvVideoMeta},
	// 女優頁同理，要排在 /av/actress 的 Prefix 通用卡前面
	{Pattern: avActressPattern, Title: avActressSection, Description: "搜尋演員資料與作品索引的整理工具。", Apply: applyAvActressMeta},
	{Path: "/", Title: siteName, Description: defaultDescription},
	// joyu.fyi 首頁（入口頁）：nginx 補上前綴後是 /av
	{Path: "/av", Title: joyuSiteName, Description: joyuDescription},
	{Path: "/av/video", Title: avVideoSection, Description: "以番號、標籤、演員與片名搜尋影片資料的整理工具。", Prefix: true},
	{Path: "/av/actress", Title: avActressSection, Description: "搜尋演員資料與作品索引的整理工具。", Prefix: true},
	{Path: "/data/tw-stats", Title: "台灣指標", Description: "查詢台灣公開統計指標，快速瀏覽資料趨勢與歷史紀錄。", Prefix: true},
	{Path: "/data/vtubers", Title: vtuberTitle, Description: vtuberDescription},
	{Path: "/data/rates", Title: "匯率", Description: "查詢主要貨幣匯率，並提供簡單的匯率換算工具。"},
	{Path: "/data/fire/realtime", Title: "即時消防出勤記錄", Description: "整理即時消防出勤公開資料，方便快速瀏覽事件列表。"},
	{Path: "/data/etf/yieldmax", Title: "YieldMax ETF 配息統計", Description: "整理 YieldMax ETF 配息資料、歷史紀錄與分割資訊。"},
	{Path: "/data/etf/twse", Title: "ETF 投資導航", Description: "整理台股 ETF 除息、填息與歷史統計資料的投資輔助工具。"},
	{Path: "/tools/crawler", Title: "爬蟲工具", Description: "以規則設定方式測試網頁資料擷取結果的工具。"},
	{Path: "/tools/thread/capture", Title: "Threads 截圖工具", Description: "將 Threads 貼文轉成適合保存與分享的截圖。"},
	{Path: "/tools/webshot", Title: "網站截圖工具", Description: "產生網站完整頁面截圖、縮圖與歷史紀錄連結，方便保存網頁狀態。", Prefix: true},
	{Path: "/tools/userscripts", Title: "Userscripts 列表", Description: "整理 Faryne 維護或使用中的 userscripts 工具列表。"},
	{Path: "/nekomaid/tools", Title: "抓圖工具", SiteName: nekomaidSiteName, Description: nekomaidToolsDescription, Prefix: true},
	{Path: "/nekomaid", Title: nekomaidSiteName, SiteName: nekomaidSiteName, Description: nekomaidDescription, Prefix: true},
}

// RenderHTML 回傳 HTML 與 HTTP 狀態碼（看不到的內容是 404，禁抓的作品是 410）
func RenderHTML(req modelSNS.RenderRequest) (string, int, error) {
	if html, status, err := RenderNekomaidMissing(req.Path); status != http.StatusOK {
		return html, status, err
	}
	meta := BuildMeta(req)
	html, err := executeTemplate(meta)
	if err != nil {
		return "", 0, err
	}
	if meta.Status == 0 {
		meta.Status = http.StatusOK
	}
	return html, meta.Status, nil
}

func executeTemplate(meta modelSNS.Meta) (string, error) {
	var out strings.Builder
	err := htmlTemplate.Execute(&out, meta)
	return out.String(), err
}

func BuildMeta(req modelSNS.RenderRequest) modelSNS.Meta {
	// frontendPath 保留 /storyteller 前綴用來比對 pathCollection（nginx 轉給後端時會補上這段），
	// publicPath 才是要顯示在 canonical/OG url 上的真實網址：steamloom.works 是獨立站，
	// 同樣的故事頁面在該網域是掛在根路徑，沒有這段前綴。
	frontendPath := normalizeFrontendPath(req.Path)
	// faryne.dev/storyteller/* 跟 steamloom.works 是同一份內容，一律以 SteamLoom 為準，
	// canonical 指回 steamloom.works，避免兩個網域重複收錄
	steamloom := isSteamLoomHost(req.Host) || isStorytellerPath(frontendPath)
	// AV 頁面已搬到 joyu.fyi：canonical 一律指向 joyu.fyi，站名、描述、預覽圖也不能帶 faryne.dev 的品牌
	joyu := !steamloom && (isJoyuHost(req.Host) || isAvPath(frontendPath))

	frontendOrigin := frontendOrigin()
	currentSiteName := siteName
	currentDescription := defaultDescription
	imagePath, imageWidth, imageHeight := defaultImagePath, 0, 0
	publicPath := frontendPath
	if steamloom {
		frontendOrigin = steamloomOrigin
		currentSiteName = steamloomSiteName
		currentDescription = steamloomDescription
		imagePath, imageWidth, imageHeight = steamloomDefaultImagePath, storytellerOGImageWidth, storytellerOGImageHeight
		publicPath = strings.TrimPrefix(frontendPath, storytellerPathPrefix)
		if publicPath == "" {
			publicPath = "/"
		}
	} else if joyu {
		frontendOrigin = joyuOrigin
		currentSiteName = joyuSiteName
		currentDescription = joyuDescription
		imagePath = joyuDefaultImagePath
		publicPath = joyuPublicPath(frontendPath)
	}

	cleanQuery := stripTrackingQuery(req.Query)
	canonical := withQuery(absoluteURL(frontendOrigin, publicPath), cleanQuery)

	meta := modelSNS.Meta{
		Title:       currentSiteName,
		SiteName:    currentSiteName,
		Description: currentDescription,
		Canonical:   canonical,
		Image:       absoluteURL(frontendOrigin, imagePath),
		ImageWidth:  imageWidth,
		ImageHeight: imageHeight,
		Robots:      "index, follow",
		Type:        "website",
		RedirectURL: canonical,
		SiteURL:     frontendOrigin,
		SchemaType:  "WebPage",
	}

	if matched, matches, ok := matchPathMeta(frontendPath); ok {
		if matched.SiteName != "" {
			meta.SiteName = matched.SiteName
		}
		meta.Title = fullTitleForSite(matched.Title, meta.SiteName)
		meta.Description = matched.Description
		if matched.Image != "" {
			meta.Image = absoluteURL(frontendOrigin, matched.Image)
		}
		if matched.Apply != nil {
			matched.Apply(&meta, matches)
		}
	}

	return meta
}

func applyLegacyNekomaidMeta(meta *modelSNS.Meta, matches []string) {
	site := matches[1]
	segments := []string{"", "nekomaid", site}
	if len(matches) > 2 && matches[2] != "" {
		segments = append(segments, matches[2])
	}
	if len(matches) > 3 && matches[3] != "" {
		segments = append(segments, matches[3])
	}

	targetPath := strings.Join(segments, "/")
	frontendOrigin := frontendOrigin()
	meta.Canonical = absoluteURL(frontendOrigin, targetPath)
	meta.RedirectURL = meta.Canonical

	if len(matches) > 3 && matches[2] != "" && matches[3] != "" {
		applyNekomaidArtworkMeta(meta, site, matches[2], matches[3])
	}
}

func applyNekomaidArtworkMetaFromMatches(meta *modelSNS.Meta, matches []string) {
	applyNekomaidArtworkMeta(meta, matches[1], matches[2], matches[3])
}

func applyNekomaidArtworkMeta(meta *modelSNS.Meta, site string, authorID string, artworkID string) {
	artwork, authorName, ok := fetchNekomaidArtworkMeta(site, authorID, artworkID)
	if !ok {
		return
	}

	title := strings.TrimSpace(artwork.Title)
	if title == "" {
		title = artworkID
	}
	meta.Title = fullTitleForSite(title, meta.SiteName)

	parts := []string{fmt.Sprintf("「%s」", title)}
	if authorName != "" {
		parts = append(parts, "作者："+authorName)
	}
	if siteLabel := nekomaidSiteLabel(site); siteLabel != "" {
		parts = append(parts, "來源："+siteLabel)
	}
	if len(artwork.Tags) > 0 {
		parts = append(parts, "標籤："+strings.Join(limitStrings(artwork.Tags, 8), "、"))
	}
	if len(artwork.Photos) > 1 {
		parts = append(parts, fmt.Sprintf("共 %d 張圖片", len(artwork.Photos)))
	}
	meta.Description = strings.Join(parts, "，") + "。"

	if image := nekomaidArtworkImage(artwork); image != "" && !nekomaidArtworkIsR18(artwork) {
		meta.Image = image
	}
}

func fetchNekomaidArtworkMetaFromAPI(site string, authorID string, artworkID string) (nekomaidArtworkMeta, string, bool) {
	cacheKey := fmt.Sprintf("sns:nekomaid:artwork:%s:%s:%s", site, authorID, artworkID)
	if r := client.GetRedis(enum.RedisDefault); r != nil {
		if raw, err := r.Get(cacheKey).Result(); err == nil && raw != "" {
			var cached nekomaidArtworkAPIResponse
			if err := json.Unmarshal([]byte(raw), &cached); err == nil {
				artwork, ok := nekomaidResponseArtwork(cached)
				if ok {
					return artwork, nekomaidAuthorName(cached), true
				}
			}
		}
	}

	apiURL := fmt.Sprintf("%s/%s/%s/%s", nekomaidAPIBase, url.PathEscape(site), url.PathEscape(authorID), url.PathEscape(artworkID))
	httpClient := http.Client{Timeout: 5 * time.Second}
	resp, err := httpClient.Get(apiURL)
	if err != nil {
		return nekomaidArtworkMeta{}, "", false
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return nekomaidArtworkMeta{}, "", false
	}

	var data nekomaidArtworkAPIResponse
	if err := json.NewDecoder(resp.Body).Decode(&data); err != nil {
		return nekomaidArtworkMeta{}, "", false
	}
	artwork, ok := nekomaidResponseArtwork(data)
	if !ok {
		return nekomaidArtworkMeta{}, "", false
	}

	if r := client.GetRedis(enum.RedisDefault); r != nil {
		if raw, err := json.Marshal(data); err == nil {
			_ = r.Set(cacheKey, string(raw), 24*time.Hour).Err()
		}
	}

	return artwork, nekomaidAuthorName(data), true
}

func nekomaidResponseArtwork(response nekomaidArtworkAPIResponse) (nekomaidArtworkMeta, bool) {
	artwork := response.Data.Artwork
	return artwork, strings.TrimSpace(artwork.Title) != "" || strings.TrimSpace(artwork.ArtworkID) != ""
}

func nekomaidAuthorName(response nekomaidArtworkAPIResponse) string {
	return strings.TrimSpace(response.Data.Author.Nickname)
}

// nekomaidArtworkImage 預覽圖優先用 480px 縮圖；舊作品可能只有 120px 的
func nekomaidArtworkImage(artwork nekomaidArtworkMeta) string {
	for _, thumb := range []string{artwork.Thumb480, artwork.Thumb} {
		if strings.TrimSpace(thumb) != "" {
			return thumb
		}
	}
	if len(artwork.Photos) > 0 {
		return strings.TrimSpace(artwork.Photos[0].URL)
	}
	return ""
}

func nekomaidArtworkIsR18(artwork nekomaidArtworkMeta) bool {
	if artwork.R18 {
		return true
	}
	switch value := artwork.IsR18.(type) {
	case bool:
		return value
	case float64:
		return value > 0
	case string:
		return value == "1" || strings.EqualFold(value, "true")
	default:
		return false
	}
}

func nekomaidSiteLabel(site string) string {
	switch site {
	case "pixiv":
		return "Pixiv"
	case "nico":
		return "Niconico 靜畫"
	case "tinami":
		return "TINAMI"
	default:
		return site
	}
}

func limitStrings(values []string, limit int) []string {
	if len(values) <= limit {
		return values
	}
	return values[:limit]
}

func applyTwseETFMeta(meta *modelSNS.Meta, code string) {
	meta.Title = fullTitle(fmt.Sprintf("%s ETF 投資導航", code))
	meta.Description = fmt.Sprintf("查看 %s 的台股 ETF 除息、填息勝率、均線與歷史統計資料。", code)

	row, err := twse.GetHistoryDivByCode(code)
	if err != nil {
		return
	}

	name := strings.TrimSpace(row.ETF.Name)
	if name == "" {
		return
	}

	meta.Title = fullTitle(fmt.Sprintf("%s %s", row.ETF.Code, name))
	parts := []string{fmt.Sprintf("%s %s 的台股 ETF 除息、填息與技術統計", row.ETF.Code, name)}
	if row.ETF.Share > 0 {
		parts = append(parts, fmt.Sprintf("最近配息 %.4f 元", row.ETF.Share))
	}
	if row.ETF.WinRate > 0 || row.ETF.TotalExCount > 0 {
		parts = append(parts, fmt.Sprintf("歷史填息勝率 %.2f%%", row.ETF.WinRate))
	}
	if row.ETF.LatestClose > 0 {
		parts = append(parts, fmt.Sprintf("最新收盤價 %.2f 元", row.ETF.LatestClose))
	}
	meta.Description = strings.Join(parts, "，") + "。"
}

func applyNCCCMeta(meta *modelSNS.Meta, matches []string) {
	if len(matches) < 2 || strings.TrimSpace(matches[1]) == "" {
		return
	}

	_, indexInfo, ok := nccc.ResolveIndexToken(matches[1])
	if !ok || strings.TrimSpace(indexInfo.Text) == "" {
		return
	}

	text := strings.TrimSpace(indexInfo.Text)
	meta.Title = fullTitle("NCCC 信用卡消費資料 - " + text)
	meta.Description = fmt.Sprintf("查詢 NCCC「%s」信用卡公開資料，依年月、地區與欄位條件篩選消費統計。", text)
}

func matchPathMeta(frontendPath string) (pathMeta, []string, bool) {
	for _, route := range pathCollection {
		if route.Pattern != nil {
			if matches := route.Pattern.FindStringSubmatch(frontendPath); len(matches) > 0 {
				return route, matches, true
			}
			continue
		}

		if route.Path == frontendPath || (route.Prefix && route.Path != "/" && strings.HasPrefix(frontendPath, route.Path+"/")) {
			return route, nil, true
		}
	}

	return pathMeta{}, nil, false
}

func fullTitle(page string) string {
	return fullTitleForSite(page, siteName)
}

func fullTitleForSite(page string, currentSiteName string) string {
	page = strings.TrimSpace(page)
	if currentSiteName == "" {
		currentSiteName = siteName
	}
	if page == "" || page == currentSiteName {
		return currentSiteName
	}
	return page + " | " + currentSiteName
}

func frontendOrigin() string {
	origin := strings.TrimRight(config.EnvConfig().FrontendPath, "/")
	if origin == "" {
		return defaultFrontendURL
	}
	return origin
}

// isStorytellerPath 判斷是不是 faryne.dev 巢狀模式下的 storyteller 頁面（nginx 轉 steamloom.works 時也會補上這段前綴）
func isStorytellerPath(frontendPath string) bool {
	return frontendPath == storytellerPathPrefix || strings.HasPrefix(frontendPath, storytellerPathPrefix+"/")
}

func isSteamLoomHost(host string) bool {
	host = strings.ToLower(strings.TrimSpace(host))
	return host == "steamloom.works" || host == "www.steamloom.works"
}

// tinamiPrefixPattern 舊的 TINAMI 作品網址帶 ti 前綴，一律轉成只有數字的正式網址，避免同一件作品有兩個 canonical
var tinamiPrefixPattern = regexp.MustCompile(`^((?:/nekomaid)?/tinami/[^/]+/)ti(\d+)$`)

// normalizeFrontendPath 把爬蟲請求的路徑還原成前端路徑：
//   - 先解碼：有些平台會把 @ 送成 %40（/data/vtubers/%40name），不解碼就比對不到
//   - 開頭的 sns 段全部剝掉：og:url 指向 /sns/...，平台照它重抓時 nginx 又會再補一層 /sns，
//     Params("*") 拿到的是 sns/data/...（沒有開頭斜線），只剝一次會變成比對不到任何頁面的通用卡
func normalizeFrontendPath(value string) string {
	value = strings.TrimSpace(value)
	if unescaped, err := url.PathUnescape(value); err == nil {
		value = unescaped
	}
	value = strings.ReplaceAll(value, "\\", "/")
	if value == "" || strings.Contains(value, "://") || strings.HasPrefix(value, "//") {
		return "/"
	}
	if !strings.HasPrefix(value, "/") {
		value = "/" + value
	}
	cleaned := path.Clean(value)
	for cleaned == "/sns" || strings.HasPrefix(cleaned, "/sns/") {
		cleaned = strings.TrimPrefix(cleaned, "/sns")
	}
	if cleaned == "" || cleaned == "." || cleaned == "/." {
		return "/"
	}
	return tinamiPrefixPattern.ReplaceAllString(cleaned, "$1$2")
}

func absoluteURL(origin string, targetPath string) string {
	if parsed, err := url.Parse(targetPath); err == nil && parsed.IsAbs() {
		return parsed.String()
	}

	base, err := url.Parse(origin)
	if err != nil {
		return defaultFrontendURL + targetPath
	}
	ref := &url.URL{Path: targetPath}
	return base.ResolveReference(ref).String()
}

func withQuery(target string, query string) string {
	query = strings.TrimPrefix(strings.TrimSpace(query), "?")
	if query == "" {
		return target
	}
	parsed, err := url.Parse(target)
	if err != nil {
		return target
	}
	parsed.RawQuery = query
	return parsed.String()
}

func stripTrackingQuery(query string) string {
	query = strings.TrimPrefix(strings.TrimSpace(query), "?")
	if query == "" {
		return ""
	}

	values, err := url.ParseQuery(query)
	if err != nil {
		return query
	}

	for key := range values {
		normalizedKey := strings.ToLower(key)
		if isTrackingQueryKey(normalizedKey) {
			delete(values, key)
		}
	}

	return values.Encode()
}

func isTrackingQueryKey(key string) bool {
	if strings.HasPrefix(key, "utm_") {
		return true
	}

	switch key {
	case "fbclid",
		"fbc_id",
		"fb_action_ids",
		"fb_action_types",
		"fb_source",
		"igshid",
		"twclid",
		"li_fat_id",
		"trk",
		"trkemail",
		"lipi",
		"ttclid",
		"gclid",
		"dclid",
		"gbraid",
		"wbraid",
		"msclkid",
		"yclid",
		"mc_cid",
		"mc_eid",
		"vero_id",
		"_hsenc",
		"_hsmi",
		"mkt_tok",
		"scid",
		"si",
		"spm",
		"ref_src",
		"ref_url",
		"share_id",
		"sharecid",
		"feature",
		"app",
		"entry_point",
		"source",
		"campaign_id",
		"ad_id",
		"adgroup_id",
		"creative_id",
		"gad_source":
		return true
	default:
		return false
	}
}

var htmlTemplate = template.Must(template.New("sns").Parse(`<!doctype html>
<html lang="zh-Hant-TW">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{{ .Title }}</title>
  <link rel="canonical" href="{{ .Canonical }}">
  <meta name="description" content="{{ .Description }}">
  <meta name="robots" content="{{ .Robots }}">
  <meta name="theme-color" content="#1976d2">
  <meta property="og:type" content="{{ .Type }}">
  <meta property="og:site_name" content="{{ .SiteName }}">
  <meta property="og:locale" content="zh_TW">
  <meta property="og:title" content="{{ .Title }}">
  <meta property="og:description" content="{{ .Description }}">
  <meta property="og:url" content="{{ .Canonical }}">
  <meta property="og:image" content="{{ .Image }}">
  {{- if .ImageWidth }}
  <meta property="og:image:width" content="{{ .ImageWidth }}">
  <meta property="og:image:height" content="{{ .ImageHeight }}">
  {{- end }}
  <meta property="og:image:alt" content="{{ .Title }}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{{ .Title }}">
  <meta name="twitter:description" content="{{ .Description }}">
  <meta name="twitter:image" content="{{ .Image }}">
  <script type="application/ld+json">{
    "@context":"https://schema.org",
    "@type":{{ .SchemaType }},
    "name":{{ .Title }},
    "url":{{ .Canonical }},
    "description":{{ .Description }},
    "inLanguage":"zh-Hant-TW",
    {{- if .AuthorName }}
    "author":{"@type":"Person","name":{{ .AuthorName }}},
    {{- end }}
    "isPartOf":{"@type":"WebSite","name":{{ .SiteName }},"url":{{ .SiteURL }}}
  }</script>
</head>
<body>
  <main>
    <h1>{{ .Title }}</h1>
    <p>{{ .Description }}</p>
    {{- if .RedirectURL }}
    <p><a href="{{ .RedirectURL }}">前往頁面</a></p>
    {{- end }}
  </main>
  {{- if .RedirectURL }}
  <script>location.replace({{ .RedirectURL }});</script>
  {{- end }}
</body>
</html>`))
