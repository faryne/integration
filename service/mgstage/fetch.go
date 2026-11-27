package mgstage

import (
	"errors"
	"time"
)

const (
	// requestDelay 每個請求之間喘口氣：每日同步只多一兩分鐘，長區間回補則把請求頻率壓低，降低被擋的機率
	requestDelay = time.Second
	// fetchAttempts 單筆商品頁最多試幾次（間隔 1s、2s），跟 DMM 明細一致
	fetchAttempts = 3
)

// FetchProducts 逐筆抓商品頁，不會讓整批失敗：商品頁上沒有品番（下架、取消）的放進 notFound，
// 重試後仍抓不到的放進 failed（預約同步要分開兩者，只有確定查無才能刪）
func FetchProducts(nos []string) (products []Product, failed, notFound []string) {
	for _, no := range nos {
		time.Sleep(requestDelay)
		switch p, err := fetchProductWithRetry(no); {
		case err == nil:
			products = append(products, p)
		case errors.Is(err, ErrProductNotFound):
			notFound = append(notFound, no)
		default:
			failed = append(failed, no)
		}
	}
	return products, failed, notFound
}

func fetchProductWithRetry(no string) (p Product, err error) {
	for attempt := range fetchAttempts {
		if attempt > 0 {
			time.Sleep(time.Duration(1<<(attempt-1)) * time.Second)
		}
		// 頁面上沒有品番是確定的結果，重試也不會變
		if p, err = FetchProduct(no); err == nil || errors.Is(err, ErrProductNotFound) {
			return p, err
		}
	}
	return p, err
}
