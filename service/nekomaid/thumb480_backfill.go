package nekomaid

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

	"faryne.dev/config"
	"faryne.dev/model/entity/nekomaid"
	"faryne.dev/model/enum"
	nekomaidRepo "faryne.dev/repository/nekomaid"
	"faryne.dev/service/client"
	"faryne.dev/service/log"
	"github.com/aws/aws-sdk-go-v2/service/s3"
	elasticsearch "github.com/elastic/go-elasticsearch/v7"
	"github.com/elastic/go-elasticsearch/v7/esapi"
	"go.uber.org/zap"
)

const (
	thumb480Workers     = 2 // 同時處理的作品數；解碼原圖很吃記憶體，正式機還要跑網站
	thumb480MaxAttempts = 3 // 同一件作品失敗幾次後不再重試
	// 連續失敗這麼多件多半是憑證或網路問題，不是原圖壞掉，整批停下來，免得把正常作品都記成失敗
	thumb480MaxConsecutiveFailures = 20
)

// errThumb480Source 原圖本身有問題（遺失、壞檔、資料不完整），只跳過這一件；其他錯誤（ES、MySQL、上傳）會停掉整批
type errThumb480Source struct{ error }

func (e errThumb480Source) Unwrap() error { return e.error }

// RunThumb480Backfill 替舊作品補做 480 縮圖，從最新的作品往回做；做過的作品 full_content 已有 thumb_480，
// 所以中斷後重跑會從沒做完的地方繼續。每次最多 NEKOMAID_THUMB480_DAILY_LIMIT 件，limitOverride 有值時以它為準。
// 只在 production 跑（理由同 RunForbiddenSync）。
func RunThumb480Backfill(limitOverride string) {
	if !config.EnvConfig().IsProduction() {
		log.Logger().Info("Skip nekomaid thumb480 backfill outside production")
		return
	}
	limit := config.EnvConfig().NekomaidThumb480DailyLimit
	if limitOverride != "" {
		var err error
		if limit, err = strconv.Atoi(limitOverride); err != nil {
			log.Logger().Error("Invalid nekomaid thumb480 limit", zap.Error(err))
			return
		}
	}
	if limit <= 0 {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 6*time.Hour)
	defer cancel()
	done, failed, err := backfillThumb480(ctx, limit)
	fields := []zap.Field{zap.Int("done", done), zap.Int("failed", failed)}
	if err != nil {
		log.Logger().Error("Nekomaid thumb480 backfill stopped", append(fields, zap.Error(err))...)
		return
	}
	log.Logger().Info("Nekomaid thumb480 backfill finished", fields...)
}

func backfillThumb480(ctx context.Context, limit int) (done, failed int, err error) {
	es := client.GetElasticSearch(enum.ESDefault)
	if es == nil {
		return 0, 0, errors.New("elasticsearch client is not initialized")
	}
	repo := nekomaidRepo.NewThumb480Repository()
	forbidden, err := repo.ForbiddenKeys()
	if err != nil {
		return 0, 0, fmt.Errorf("load forbidden artworks: %w", err)
	}
	exhausted, err := repo.ExhaustedKeys(thumb480MaxAttempts)
	if err != nil {
		return 0, 0, fmt.Errorf("load failed artworks: %w", err)
	}
	keys, err := repo.Pending(limit, artworkKeySkipper(forbidden, exhausted))
	if err != nil {
		return 0, 0, fmt.Errorf("load pending artworks: %w", err)
	}

	b := &thumb480Backfiller{repo: repo, es: es, s3Client: newS3Client(ctx)}
	return runThumb480Batch(ctx, keys, b.process, repo.AddFailure)
}

// artworkKeySkipper 判斷作品要不要略過：禁抓中（整個畫師或單一作品），或列在 exhausted（已放棄補縮圖）
func artworkKeySkipper(forbidden, exhausted []nekomaid.ArtworkKey) func(nekomaid.ArtworkKey) bool {
	skipped := make(map[nekomaid.ArtworkKey]bool, len(forbidden)+len(exhausted))
	for _, key := range append(forbidden, exhausted...) {
		key.Site = enum.NekomaidSite(strings.ToLower(string(key.Site)))
		skipped[key] = true
	}
	return func(key nekomaid.ArtworkKey) bool {
		key.Site = enum.NekomaidSite(strings.ToLower(string(key.Site)))
		return skipped[key] || skipped[nekomaid.ArtworkKey{Site: key.Site, AuthorId: key.AuthorId}]
	}
}

// runThumb480Batch 以固定數量的 worker 處理整批；原圖有問題的記下來繼續，其他錯誤停掉整批
func runThumb480Batch(ctx context.Context, keys []nekomaid.ArtworkKey, process func(context.Context, nekomaid.ArtworkKey) error,
	addFailure func(nekomaid.ArtworkKey, string) error) (done, failed int, err error) {
	ctx, stop := context.WithCancelCause(ctx)
	defer stop(nil)

	var mu sync.Mutex
	consecutive := 0
	finish := func(key nekomaid.ArtworkKey, err error) {
		mu.Lock()
		defer mu.Unlock()
		if err == nil {
			done++
			consecutive = 0
			return
		}
		if ctx.Err() != nil {
			return // 整批已經要停了，這個錯誤只是被中斷，不能算在作品頭上
		}
		var sourceErr errThumb480Source
		if !errors.As(err, &sourceErr) {
			stop(fmt.Errorf("%s/%s: %w", key.Site, key.ArtworkId, err))
			return
		}
		failed++
		consecutive++
		log.Logger().Warn("Nekomaid thumb480 source failed", zap.String("site", string(key.Site)),
			zap.String("author_id", key.AuthorId), zap.String("artwork_id", key.ArtworkId), zap.Error(err))
		if err := addFailure(key, err.Error()); err != nil {
			stop(fmt.Errorf("save failure: %w", err))
		} else if consecutive >= thumb480MaxConsecutiveFailures {
			stop(fmt.Errorf("%d artworks failed in a row, last error: %w", consecutive, sourceErr))
		}
	}

	queue := make(chan nekomaid.ArtworkKey)
	var wg sync.WaitGroup
	for range thumb480Workers {
		wg.Go(func() {
			for key := range queue {
				finish(key, process(ctx, key))
			}
		})
	}
feed:
	for _, key := range keys {
		select {
		case queue <- key:
		case <-ctx.Done():
			break feed
		}
	}
	close(queue)
	wg.Wait()
	return done, failed, context.Cause(ctx)
}

type thumb480Backfiller struct {
	repo     *nekomaidRepo.Thumb480Repository
	es       *elasticsearch.Client
	s3Client *s3.Client
}

// process 處理一件作品。MySQL 最後才寫：它是「做完了」的記號，前面任何一步失敗，下次都會整件重做
func (b *thumb480Backfiller) process(ctx context.Context, key nekomaid.ArtworkKey) error {
	raw, err := b.repo.RawContent(key)
	if err != nil {
		return fmt.Errorf("load full_content: %w", err)
	}
	source, err := parseThumb480Source(raw)
	if err != nil {
		return errThumb480Source{err}
	}
	img, err := loadThumb480Image(ctx, b.s3Client, source)
	if err != nil {
		return errThumb480Source{err}
	}
	thumbURL, err := uploadThumb480(ctx, b.s3Client, img, source.ThumbKey)
	if err != nil {
		return fmt.Errorf("upload thumbnail: %w", err)
	}
	if err := updateIndexedThumb480(ctx, b.es, key, thumbURL); err != nil {
		return fmt.Errorf("update elasticsearch: %w", err)
	}
	// 下載與縮圖要花時間，寫入時重讀最新內容，只加上 thumb_480
	err = b.repo.UpdateContent(key, func(raw string) (string, error) { return addThumb480(raw, thumbURL) })
	if err != nil && !errors.Is(err, sql.ErrNoRows) { // 處理途中作品被刪掉就不用寫
		return fmt.Errorf("save full_content: %w", err)
	}
	return nil
}

// updateIndexedThumb480 只在既有的 ES 文件加上 thumb_480，不重建整筆，published_dt（列表順序）不會變；
// 索引裡沒有這件作品時不新增，之後若重新索引會從 full_content 帶入。
func updateIndexedThumb480(ctx context.Context, es *elasticsearch.Client, key nekomaid.ArtworkKey, thumbURL string) error {
	// 舊文件的 _id 不一定是 site-author-artwork，所以用欄位內容找
	ids, err := indexedArtworkIDs(ctx, es, nekomaid.ArtworkForbidden{Site: key.Site, AuthorId: key.AuthorId, ArtworkId: key.ArtworkId})
	if err != nil {
		return err
	}
	for _, id := range ids {
		if err := updateIndexedArtwork(ctx, es, id, map[string]any{"thumb_480": thumbURL}); err != nil {
			return err
		}
	}
	return nil
}

// updateIndexedArtwork 只改一份既有 ES 文件的指定欄位
func updateIndexedArtwork(ctx context.Context, es *elasticsearch.Client, id string, fields map[string]any) error {
	resp, err := esRequest(es, map[string]any{"doc": fields}, func(body io.Reader) (*esapi.Response, error) {
		resp, err := es.Update("nekomaid", id, body, es.Update.WithContext(ctx), es.Update.WithRetryOnConflict(3))
		if err == nil && resp.StatusCode == http.StatusNotFound {
			resp.StatusCode = http.StatusOK // 查到之後剛好被禁抓拉掉，不用更新
		}
		return resp, err
	})
	if err != nil {
		return err
	}
	return resp.Body.Close()
}
