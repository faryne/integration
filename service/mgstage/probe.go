package mgstage

import (
	"encoding/json"
	"fmt"
	"os"
	"time"
)

const (
	// probeLimit PoC 最多只抓幾部，避免手動測試時打太多請求
	probeLimit = 10
	// requestDelay 每個請求之間喘口氣，降低被擋的機率
	requestDelay = time.Second
)

// RunProbe PoC（-cmd mgstage-probe）：列出區間內的作品，抓前 probeLimit 部的商品頁印成 JSON，不寫 DB／ES。
// dayFrom／dayTo 格式 YYYY-MM-DD，沒帶就是今天（東京時間）
func RunProbe(dayFrom, dayTo string) {
	ids, err := SearchByRange(dayFrom, dayTo, 1)
	if err != nil {
		fmt.Fprintln(os.Stderr, "search failed:", err)
		return
	}
	fmt.Fprintf(os.Stderr, "第 1 頁共 %d 部，抓前 %d 部的商品頁\n", len(ids), min(len(ids), probeLimit))

	enc := json.NewEncoder(os.Stdout)
	enc.SetEscapeHTML(false)
	enc.SetIndent("", "  ")
	for _, id := range ids[:min(len(ids), probeLimit)] {
		time.Sleep(requestDelay)
		p, err := FetchProduct(id)
		if err != nil {
			fmt.Fprintf(os.Stderr, "%s: %v\n", id, err)
			continue
		}
		_ = enc.Encode(p)
	}
}
