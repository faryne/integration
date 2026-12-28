package retrieve

import (
	"time"

	"faryne.dev/model/enum"
	"faryne.dev/service/client"
	"faryne.dev/service/log"
	"go.uber.org/zap"
)

const (
	// 每個 IP 每 10 分鐘最多抓 30 件；userscript 連續抓一個畫師的作品也夠用
	rateLimit      = 30
	rateWindow     = 10 * time.Minute
	rateLimitIPKey = "nekomaid:retrieve:ip:"
)

// AllowRequest 抓圖 API 不用登入，依 IP 限制次數。Redis 異常時放行，不讓限流故障擋住抓圖；MCP 有登入，不經過這裡
func AllowRequest(ip string) bool {
	allowed, err := client.AllowFixedWindow(client.GetRedis(enum.RedisDefault), rateLimitIPKey+ip, rateLimit, rateWindow)
	if err != nil {
		log.Logger().Warn("Nekomaid retrieve rate limit unavailable, allowing request", zap.Error(err))
		return true
	}
	return allowed
}
