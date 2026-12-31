package main

import (
	"context"
	"time"

	"faryne.dev/model/enum"
	avService "faryne.dev/service/av"
	erogeService "faryne.dev/service/eroge"
	"faryne.dev/service/log"
	"faryne.dev/service/nccc"
	nekomaidService "faryne.dev/service/nekomaid"
	nekomaidAccount "faryne.dev/service/nekomaid/account"
	ratesService "faryne.dev/service/rates"
	storytellerService "faryne.dev/service/storyteller"
	storytellerNotifyService "faryne.dev/service/storytellernotify"
	storytellerOAuthService "faryne.dev/service/storytelleroauth"
	"faryne.dev/service/taipower"
	"faryne.dev/service/twse"
	"faryne.dev/service/twstats"
	vtuberService "faryne.dev/service/vtuber"
)

type cronJobConfig struct {
	Name     string
	Schedule string
	Enabled  bool
	Handler  func()
}

// cronGroup 一個功能群：Enabled 為 false 時，底下所有 job 都不會進排程（手動用 -cmd 執行不受影響）。
type cronGroup struct {
	Enabled bool
	Jobs    []cronJobConfig
}

// cronJobs 依功能群分桶存放；新增 job 前直接看有沒有對應的 group key，不用翻整份平鋪清單。
var cronJobs = map[string]cronGroup{
	"eroge-youtube": {
		Enabled: true,
		Jobs: []cronJobConfig{
			{
				Name:     "eroge-youtube-add-brand",
				Schedule: "",
				Enabled:  true,
				Handler: func() {
					erogeService.RunAddBrand(
						commandParams.Value("brandName"),
						commandParams.Value("youtubeChannel"),
					)
				},
			},
			{
				Name:     "eroge-youtube-import-brands",
				Schedule: "",
				Enabled:  true,
				Handler: func() {
					erogeService.RunImportBrands(commandParams.Value("csvFile"))
				},
			},
			{
				Name:     "eroge-youtube-update-brand",
				Schedule: "",
				Enabled:  true,
				Handler: func() {
					erogeService.RunUpdateBrand(
						commandParams.Value("brandId"),
						commandParams.Value("youtubeURL"),
					)
				},
			},
			{
				Name:     "eroge-youtube-delete-brand",
				Schedule: "",
				Enabled:  true,
				Handler: func() {
					erogeService.RunDeleteBrand(commandParams.Value("brandId"))
				},
			},
			{
				Name:     "eroge-youtube-import-playlist-brands",
				Schedule: "",
				Enabled:  true,
				Handler: func() {
					erogeService.RunImportPlaylistBrands(commandParams.Value("playlist"))
				},
			},
			{
				Name:     "eroge-youtube-resync-brand-videos",
				Schedule: "",
				Enabled:  true,
				Handler: func() {
					erogeService.RunResyncBrandVideos(commandParams.Value("brandIds"))
				},
			},
			{
				Name:     "eroge-youtube-backfill-video-duration",
				Schedule: "",
				Enabled:  true,
				Handler:  erogeService.RunBackfillVideoDuration,
			},
			{
				Name:     "eroge-youtube-brands",
				Schedule: "15 2 * * 1",
				Enabled:  true,
				Handler:  erogeService.RunBrandSync,
			},
			{
				Name:     "eroge-youtube-videos",
				Schedule: "45 */8 * * *",
				Enabled:  true,
				Handler:  erogeService.RunVideoSync,
			},
		},
	},
	"etf": {
		Enabled: true,
		Jobs: []cronJobConfig{
			{
				Name:     "etf-code-share-twse",
				Schedule: "0 0 * * *",
				Enabled:  true,
				Handler: func() {
					if _, err := twse.UpdateETFCodeList(); err != nil {
						log.Logger().Error("ETF code list update failed: " + err.Error())
					}
					twse.UpdateETFShare(enum.StockMarketTWSE)
				},
			},
			{
				// 證交所 ETF 分割/反分割（預告表＋已恢復買賣），回補舊資料可帶 -dayFrom/-dayTo
				Name:     "etf-split-twse",
				Schedule: "30 0 * * *",
				Enabled:  true,
				Handler: func() {
					twse.UpdateETFSplitEvents(commandParams.Value("dayFrom"), commandParams.Value("dayTo"))
				},
			},
			{
				Name:     "etf-share-otc",
				Schedule: "0 1 * * *",
				Enabled:  true,
				Handler: func() {
					twse.UpdateETFShare(enum.StockMarketOTC)
				},
			},
			{
				Name:     "etf-ticker-daily",
				Schedule: "0 15 * * *",
				Enabled:  true,
				Handler: func() {
					d := time.Now().Format(time.DateOnly)
					twse.UpdateETFTicker("twse", d)
					twse.UpdateETFTicker("otc", d)
				},
			},
			{
				Name:     "etf-ex-info",
				Schedule: "7 16 * * 1-5",
				Enabled:  true,
				Handler: func() {
					twse.UpdateExPriceAndYieldRate()
					twse.UpdateFilledDays()
					twse.UpdateETFWinRate()
				},
			},
			{
				Name:     "etf-monthly-price",
				Schedule: "0 1 1 * *",
				Enabled:  true,
				Handler: func() {
					now := time.Now()
					lastMonth := now.AddDate(0, -1, 0)
					s := twse.NewETFMonthlyPriceService()
					if err := s.UpdateMonthlyPriceByMonth(lastMonth.Year(), int(lastMonth.Month())); err != nil {
						log.Logger().Error("ETF monthly price update failed: " + err.Error())
					}
				},
			},
			{
				Name:     "etf-notify-ex",
				Schedule: "0 8 * * *",
				Enabled:  true,
				Handler: func() {
					if err := twse.NotifyUpcomingETFEx(); err != nil {
						log.Logger().Error("ETF upcoming ex-dividend notify failed: " + err.Error())
					}
				},
			},
		},
	},
	"vtuber": {
		Enabled: true,
		Jobs: []cronJobConfig{
			{
				Name:     "vtuber-hololive-talents",
				Schedule: "30 2 * * 1",
				Enabled:  true,
				Handler:  vtuberService.RunSyncTalentChannels,
			},
			{
				// 偵測直播後接著同步 Google 行事曆
				Name:     "vtuber-lives-detect",
				Schedule: "*/5 * * * *",
				Enabled:  true,
				Handler:  vtuberService.RunDetectLives,
			},
			{
				// 頻道資訊與每日統計，順便改名行事曆、清掉 Firebase 過期事件記錄
				Name:     "vtuber-stats-daily",
				Schedule: "10 3 * * *",
				Enabled:  true,
				Handler:  vtuberService.RunDailyStats,
			},
			{
				// 更新結束不到 7 天的直播的觀看與按讚數（藝人頁直播統計用）
				Name:     "vtuber-live-counts",
				Schedule: "20 3 * * *",
				Enabled:  true,
				Handler:  vtuberService.RunRefreshLiveCounts,
			},
			{
				// 一次性：從舊 Firebase 匯入 Apps Script 時代建好的行事曆（需要 VTUBER_LEGACY_FIREBASE_SECRET）
				Name:     "vtuber-import-calendars",
				Schedule: "",
				Enabled:  true,
				Handler:  vtuberService.RunImportCalendars,
			},
		},
	},
	"av": {
		Enabled: true,
		Jobs: []cronJobConfig{
			{
				Name:     "av-sync-xcity",
				Schedule: "37 1 * * 3",
				Enabled:  true,
				Handler: func() {
					avService.SyncXCityActressesCron()
				},
			},
			{
				// 從 DMM 名字「本名（別名、別名）」補女優別名；排在 xcity 每週同步之後
				Name:     "av-sync-dmm-aliases",
				Schedule: "20 4 * * 6",
				Enabled:  true,
				Handler:  avService.SyncDMMActressAliasesCron,
			},
			{
				// 配信作品寫入 MySQL dmm＋ES dmmvideos：03 點補前一天、05／22 點同步當天，22 點同步完把當天清單前 10 筆發到 TG。
				// 時段與判斷見 avService.VideoSyncSchedule；回補用 -dayFrom／-dayTo（含），-notify 1 會發 dayFrom 那天的通知
				Name:     "av-dmm-video-sync",
				Schedule: avService.VideoSyncSchedule,
				Enabled:  true,
				Handler: func() {
					avService.RunDMMVideoSync(commandParams.Value("dayFrom"), commandParams.Value("dayTo"), commandParams.Bool("notify"))
				},
			},
			{
				// MGStage 獨家作品（站內 DMM 沒有的）寫入 MySQL dmm＋ES dmmvideos：每天 04:00 同步近 3 天，錯開 DMM 03:00 那一輪。
				// 回補用 -dayFrom／-dayTo（含）；-dryRun 1 只印出每部是新增還是站內已有，不寫入。MGStage 限日本 IP，本機要開 VPN
				Name:     "av-mgstage-video-sync",
				Schedule: avService.MGStageVideoSyncSchedule,
				Enabled:  true,
				Handler: func() {
					avService.RunMGStageVideoSync(commandParams.Value("dayFrom"), commandParams.Value("dayTo"), commandParams.Bool("dryRun"))
				},
			},
			{
				// 一次性：maker_no 空著的舊文件從 DMM 內部番號推官方番號（MGStage 規格 P2）。-dryRun 1 依片商＋前綴分組印出；不帶就寫入（目前範圍只有 Prestige）
				Name:     "av-fill-maker-no",
				Schedule: "",
				Enabled:  true,
				Handler: func() {
					avService.RunFillMakerNo(commandParams.Bool("dryRun"))
				},
			},
			{
				// 一次性：全區間回補後仍是 logstash 舊文件的作品（DMM 已下架）標成 orphan
				Name:     "av-dmm-video-mark-delisted",
				Schedule: "",
				Enabled:  true,
				Handler:  avService.RunMarkDelistedVideosOrphan,
			},
			{
				// joyu.fyi 即將發售：DMM 未來 30 天的預約作品寫進影片索引（帶 release_status／fetched_at），接著跑 MGStage 預約清單（限日本 IP，本機要開 VPN）；
				// 非正式環境要把 DMM_VIDEO_INDEX 換成測試索引才會寫入，否則直接回錯誤
				Name:     "av-upcoming-sync",
				Schedule: "30 5 * * *",
				Enabled:  true,
				Handler: func() {
					avService.RunUpcomingSyncCron(commandParams.Value("days"))
				},
			},
			{
				// joyu 女優股市每月上市審核；-dryRun 1 只印出門檻對照表與名單、不寫入
				Name:     "av-market-review",
				Schedule: "50 4 1 * *",
				Enabled:  true,
				Handler: func() {
					avService.RunMarketReviewCron(commandParams.Bool("dryRun"))
				},
			},
			{
				// joyu 女優股市每天 00:00 收盤：補齊前一天的價格紀錄、收盤價寫進昨收（漲跌幅與漲跌停的基準）
				Name:     "av-market-close",
				Schedule: "0 0 * * *",
				Enabled:  true,
				Handler:  avService.RunMarketCloseCron,
			},
			{
				// joyu 行為紀錄（跳過、點開、播放）只留 180 天
				Name:     "av-signal-purge",
				Schedule: "40 4 * * *",
				Enabled:  true,
				Handler:  avService.RunSignalPurgeCron,
			},
			{
				// 空白女優：影片出演名單上有 DMM 女優 ID、xcity 與手動上稿都沒有的人自動建一筆只有名字的資料（排在 05 點影片同步之後）；
				// 名字後來被正式女優用掉的會移除。第一次跑就是回補；-dryRun 1 只印出會建／移除誰
				Name:     "av-actress-credits",
				Schedule: "30 6 * * *",
				Enabled:  true,
				Handler: func() {
					avService.RunCreditActressesCron(commandParams.Bool("dryRun"))
				},
			},
			{
				// 每週產生女優主題 JSON 上傳 S3（排在週三 xcity 同步之後）；非 production 只寫本機 tmp/actress-topics/
				Name:     "av-actress-topics",
				Schedule: "30 4 * * 4",
				Enabled:  true,
				Handler:  avService.RunActressTopicsCron,
			},
		},
	},
	"nccc": {
		Enabled: true,
		Jobs: []cronJobConfig{
			{
				Name:     "nccc-download",
				Schedule: "12 3 15 * *",
				Enabled:  true,
				Handler: func() {
					nccc.RunDownload(commandParams.Value("ncccKey"))
				},
			},
			{
				Name:     "nccc-clear-indexes",
				Schedule: "",
				Enabled:  true,
				Handler:  nccc.RunClearIndexes,
			},
		},
	},
	"storyteller": {
		Enabled: true,
		Jobs: []cronJobConfig{
			{
				// 每月 1 日把上個月（以及之前失敗的月份）的稽核事件匯出到 S3。
				Name:     "storyteller-audit-archive-export-monthly",
				Schedule: "10 3 1 * *",
				Enabled:  true,
				Handler:  storytellerService.RunAuditArchiveExport,
			},
			{
				// 每天檢查保存期限：MySQL 只刪已匯出且超過近期月數的月份，S3 只刪鎖定期已過的月份。
				Name:     "storyteller-audit-archive-maintenance-daily",
				Schedule: "40 3 * * *",
				Enabled:  true,
				Handler:  storytellerService.RunAuditArchiveMaintenance,
			},
			{
				// 找出新公開的話，依專案聚合後通知追蹤者與收藏者（最多晚 5 分鐘）
				Name:     "storyteller-notification-publish-scan",
				Schedule: "*/5 * * * *",
				Enabled:  true,
				Handler:  storytellerService.RunNotificationPublishScan,
			},
			{
				// 站內通知保留 180 天，鎖定的不清
				Name:     "storyteller-notification-purge-daily",
				Schedule: "25 4 * * *",
				Enabled:  true,
				Handler:  storytellerNotifyService.RunPurgeExpiredNotifications,
			},
			{
				Name:     "storyteller-cleanup-assistant-memory-drafts",
				Schedule: "35 4 * * *",
				Enabled:  true,
				Handler:  storytellerService.RunCleanupAssistantMemoryDrafts,
			},
			{
				// 停權滿 bannedAccountPurgeAfter（6 個月）的帳號，清除其下仍未刪除的內容
				Name:     "storyteller-purge-banned-accounts",
				Schedule: "40 4 * * *",
				Enabled:  true,
				Handler:  storytellerService.RunPurgeBannedAccounts,
			},
			{
				// OAuth DCR 是公開端點，每天清掉註冊超過 7 天仍沒完成授權的 client
				Name:     "storyteller-cleanup-oauth-clients",
				Schedule: "50 4 * * *",
				Enabled:  true,
				Handler:  storytellerOAuthService.RunCleanupUnusedClients,
			},
			{
				Name:     "storyteller-sync-agent-models-weekly",
				Schedule: "20 4 * * 1",
				Enabled:  true,
				Handler:  storytellerService.RunSyncStorytellerAgentModels,
			},
			{
				Name:     "storyteller-rotate-agent-api-keys",
				Schedule: "",
				Enabled:  true,
				Handler:  storytellerService.RunRotateStorytellerAgentAPIKeys,
			},
			{
				Name:     "storyteller-search-sync",
				Schedule: "",
				Enabled:  true,
				Handler:  storytellerService.RunSyncStorytellerSearchIndex,
			},
			{
				Name:     "storyteller-search-create-index",
				Schedule: "",
				Enabled:  true,
				Handler: func() {
					storytellerService.RunCreateStorytellerSearchIndex(commandParams.Value("searchIndexName"))
				},
			},
			{
				Name:     "storyteller-backfill-image-story-assets",
				Schedule: "",
				Enabled:  true,
				Handler:  storytellerService.RunBackfillImageStoryAssets,
			},
		},
	},
	// 各銀行現鈔牌告匯率；手動執行可加 -bank <service_name> 只跑單家
	"rates": {
		Enabled: true,
		Jobs: []cronJobConfig{
			{
				Name:     "rates-fetch",
				Schedule: "15 9 * * 1-5",
				Enabled:  true,
				Handler: func() {
					// 單家失敗已在 service 內記 log，這裡只留總結
					if err := ratesService.Run(context.Background(), commandParams.Value("bank")); err != nil {
						log.Logger().Warn("Rates fetch finished with errors: " + err.Error())
					}
				},
			},
		},
	},
	// 台電相關 job 手動執行
	"tw-stats": {
		Enabled: true,
		Jobs: []cronJobConfig{
			{
				// 每小時檢查一次：尚未載入（啟動時抓失敗）或超過 24 小時才真的重抓，兼做每日刷新與失敗重試
				Name:     "tw-stats-refresh",
				Schedule: "5 * * * *",
				Enabled:  true,
				Handler: func() {
					if err := twstats.Default.EnsureFresh(context.Background()); err != nil {
						log.Logger().Error("tw-stats refresh failed: " + err.Error())
					}
				},
			},
		},
	},
	"nekomaid": {
		Enabled: true,
		Jobs: []cronJobConfig{
			{
				// 禁抓名單異動後同步 ES：新增禁抓→拉掉、解除→回補；只動 ES，函式內只在 production 執行
				Name:     "nekomaid-forbidden-sync",
				Schedule: "*/5 * * * *",
				Enabled:  true,
				Handler:  nekomaidService.RunForbiddenSync,
			},
			{
				// 驗證信寄出超過 24 小時仍未驗證的帳號 soft delete（不分新舊帳號；從沒寄過驗證信的舊帳號不受影響）
				Name:     "nekomaid-unverified-cleanup",
				Schedule: "30 4 * * *",
				Enabled:  true,
				Handler:  nekomaidAccount.RunUnverifiedCleanup,
			},
			{
				// 舊作品補做 480 縮圖，每天最多 NEKOMAID_THUMB480_DAILY_LIMIT 件；手動試跑可加 -limit 10。函式內只在 production 執行
				Name:     "nekomaid-thumb480-backfill",
				Schedule: "10 5 * * *",
				Enabled:  true,
				Handler: func() {
					nekomaidService.RunThumb480Backfill(commandParams.Value("limit"))
				},
			},
			{
				// 一次性：有 R-18／R-18G 標籤卻標成全年齡的作品改成 R18（issue 39）。-dryRun 1 只列出清單；寫入只在 production 執行
				Name:     "nekomaid-rating-fix",
				Schedule: "",
				Enabled:  true,
				Handler: func() {
					nekomaidService.RunRatingFix(commandParams.Bool("dryRun"))
				},
			},
		},
	},
	"taipower": {
		Enabled: true,
		Jobs: []cronJobConfig{
			{
				Name:     "taipower-neighbor-recent-sync",
				Schedule: "CRON_TZ=Asia/Taipei 30 4 * * 1",
				Enabled:  true,
				Handler: func() {
					if err := taipower.RunNeighborRecentSync(); err != nil {
						log.Logger().Error("Taipower neighbor recent sync failed: " + err.Error())
					}
				},
			},
			{
				Name:     "taipower-neighbor-backfill",
				Schedule: "",
				Enabled:  true,
				Handler: func() {
					if err := taipower.RunNeighborBackfillSync(); err != nil {
						log.Logger().Error("Taipower neighbor backfill failed: " + err.Error())
					}
				},
			},
			{
				Name:     "taipower-neighbor-monthly",
				Schedule: "",
				Enabled:  true,
				Handler: func() {
					if err := taipower.RunNeighborPreviousMonthSync(); err != nil {
						log.Logger().Error("Taipower neighbor monthly crawl failed: " + err.Error())
					}
				},
			},
			{
				Name:     "taipower-neighbor-range",
				Schedule: "",
				Enabled:  true,
				Handler: func() {
					if err := taipower.RunNeighborRangeSync(
						commandParams.Value("yearMonthFrom"),
						commandParams.Value("yearMonthTo"),
					); err != nil {
						log.Logger().Error("Taipower neighbor range crawl failed: " + err.Error())
					}
				},
			},
			{
				Name:     "taipower-neighbor-sync-es",
				Schedule: "",
				Enabled:  true,
				Handler: func() {
					if err := taipower.RunNeighborFullIndexSync(); err != nil {
						log.Logger().Error("Taipower neighbor Elasticsearch sync failed: " + err.Error())
					}
				},
			},
			{
				Name:     "taipower-neighbor-generate-statistics",
				Schedule: "",
				Enabled:  true,
				Handler: func() {
					if err := taipower.RunNeighborStatisticsPublish(); err != nil {
						log.Logger().Error("Taipower neighbor statistics generation failed: " + err.Error())
					}
				},
			},
		},
	},
}

// executeCommand 依 name 找 job 手動執行；不吃 group／job 的 Enabled 開關，
// 因為手動 -cmd 是明確的人為動作，不應被自動排程開關擋下來。
func executeCommand(name string) {
	log.Logger().Info("Executing command: " + name)
	found := false
	for _, group := range cronJobs {
		for _, job := range group.Jobs {
			if job.Name == name {
				job.Handler()
				found = true
				break
			}
		}
		if found {
			break
		}
	}
	if !found {
		log.Logger().Error("Unknown command: " + name)
	}
	log.Logger().Info("Command execution finished")
}

func runCronJob(name string) {
	log.Logger().Info("CronJob triggered: " + name)
	executeCommand(name)
}
