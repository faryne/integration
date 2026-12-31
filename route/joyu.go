package route

import (
	"faryne.dev/controller/joyu"
	"faryne.dev/middleware/authsession"
	"faryne.dev/middleware/httpcache"
	"faryne.dev/middleware/joyuauth"
	authService "faryne.dev/service/auth"

	"github.com/gofiber/fiber/v3"
)

// Joyu App 版本列表，以及 joyu.fyi 登入後的個人 API：帶 joyu-firebase 的 ID token（不用 session），回應一律 no-store
func Joyu(app *fiber.App) {
	// Android 版的版本列表（App 檢查更新、網站的版本發布頁），不用登入
	app.Get("/joyu/app/releases", joyu.AppReleases)

	g := app.Group("/joyu/me", httpcache.NoStoreByDefault(), joyuauth.New())
	g.Get("/follows", joyu.Follows)
	g.Put("/follows", joyu.Follow)
	g.Delete("/follows", joyu.Unfollow)
	g.Get("/feed", joyu.Feed)
	// 即將發售頁「我追蹤的」
	g.Get("/upcoming", joyu.MyUpcoming)
	// 片單：想看／看過＋評分
	g.Get("/marks", joyu.Marks)
	g.Get("/marks/videos", joyu.MarkedVideos)
	g.Put("/marks/:no", joyu.SetMark)
	g.Delete("/marks/:no", joyu.RemoveMark)
	// 片單頁：想看、看過加上自己建的片單
	g.Get("/lists", joyu.Shelves)
	g.Post("/lists", joyu.CreateList)
	g.Put("/lists/:id", joyu.RenameList)
	g.Delete("/lists/:id", joyu.DeleteList)
	g.Get("/lists/:id/videos", joyu.ShelfVideos)
	g.Put("/lists/:id/videos/:no", joyu.AddListVideo)
	g.Delete("/lists/:id/videos/:no", joyu.RemoveListVideo)
	g.Put("/lists/:id/videos/:no/pin", joyu.PinListVideo)
	g.Get("/videos/:no/lists", joyu.ListsOfVideo)
	// 行為紀錄（跳過、點開、播放）：給找配菜的口味推薦用
	g.Post("/signals", joyu.AddSignals)
	g.Delete("/signals/:no/skip", joyu.RemoveSkip)
	g.Delete("/signals", joyu.ClearSignals)
	// 找配菜：照口味發一輪牌
	g.Get("/deck", joyu.Deck)
	// 討論版：送出留言、檢舉；個人資料（暱稱）
	g.Post("/comments", joyu.PostComment)
	g.Post("/comments/:id/report", joyu.ReportComment)
	g.Get("/profile", joyu.Profile)
	g.Put("/profile", joyu.SetProfile)
	// 女優股市：只限 Google 帳號（controller 裡擋匿名）
	g.Get("/market/wallet", joyu.MarketWallet)
	g.Get("/market/trades", joyu.MarketTrades)
	g.Get("/market/stocks/:code/quote", joyu.MarketQuote)
	g.Post("/market/stocks/:code/trades", joyu.MarketTrade)
	g.Post("/merge", joyu.Merge)
	g.Delete("", joyu.DeleteAccount)

	// 討論版的後台管理：主站登入且 users.is_admin（service 裡檢查）
	admin := app.Group("/admin/joyu", httpcache.NoStoreByDefault(), authsession.New(authService.BrandMain))
	admin.Get("/comments", joyu.AdminComments)
	admin.Delete("/comments/:id", joyu.AdminDeleteComment)
	admin.Get("/bans", joyu.AdminBans)
	admin.Post("/bans", joyu.AdminBan)
	admin.Delete("/bans/:id", joyu.AdminLiftBan)
}
