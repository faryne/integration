package route

import (
	"faryne.dev/controller/sns"
	"github.com/gofiber/fiber/v3"
)

func SNS(app *fiber.App) {
	g := app.Group("/sns")
	g.Get("", sns.Render)
	g.Get("/*", sns.Render)
	// SteamLoom 預覽圖卡：nginx 把 steamloom.works/og-image/* 轉成 /sns-image/storyteller/*
	app.Get("/sns-image/*", sns.OGImage)
	// steamloom.works 的 robots.txt／sitemap.xml（主站的放在前端 public/）
	app.Get("/sns-seo/steamloom/robots.txt", sns.SteamLoomRobots)
	app.Get("/sns-seo/steamloom/sitemap.xml", sns.SteamLoomSitemap)
	// neko.maid.tw 給搜尋引擎的作品頁、畫師頁（禁抓的回 410、不存在的回 404）、robots.txt 與 sitemap
	app.Get("/sns-seo/nekomaid/page/*", sns.NekomaidPage)
	app.Get("/sns-seo/nekomaid/robots.txt", sns.NekomaidRobots)
	app.Get("/sns-seo/nekomaid/:file", sns.NekomaidSitemap)
	// joyu.fyi 的 robots.txt（AV 女優資料站，跟主站共用前端 build）
	app.Get("/sns-seo/joyu/robots.txt", sns.JoyuRobots)
}
