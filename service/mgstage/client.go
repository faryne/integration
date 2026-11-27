// Package mgstage 抓 MGStage 前台（清單頁、商品頁）。
// MGStage 限日本 IP：prod 在東京 EC2 可直接連，本機要開 VPN，否則一律 403。
package mgstage

import (
	"context"
	"fmt"
	"net/http"
	"time"

	"faryne.dev/service/helper"
)

const (
	baseURL = "https://www.mgstage.com"
	// requestTimeout 單一請求逾時，避免對方卡住時 job 永遠停住（跟 DMM client 一致）
	requestTimeout = 30 * time.Second
)

// fetch 帶年齡確認 cookie（adc=1）抓一頁 HTML；沒帶會被導到年齡確認頁
func fetch(uri string) ([]byte, error) {
	ctx, cancel := context.WithTimeout(context.Background(), requestTimeout)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, uri, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "Mozilla/5.0")
	req.AddCookie(&http.Cookie{Name: "adc", Value: "1"})
	body, status, err := helper.DoRawWithStatus(req)
	if err != nil {
		return nil, err
	}
	if status < http.StatusOK || status >= http.StatusMultipleChoices {
		// 403 多半是 IP 不在日本
		return nil, fmt.Errorf("mgstage %s: status %d", uri, status)
	}
	return body, nil
}
