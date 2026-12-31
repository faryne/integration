package nekomaid

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"strings"
	"time"

	"faryne.dev/config"
	"faryne.dev/model/entity/nekomaid"
	"faryne.dev/model/enum"
	nekomaidRepo "faryne.dev/repository/nekomaid"
	"faryne.dev/service/client"
	"faryne.dev/service/log"
	elasticsearch "github.com/elastic/go-elasticsearch/v7"
	"github.com/elastic/go-elasticsearch/v7/esapi"
	"go.uber.org/zap"
)

// ratingFixLimit 一次最多修正幾件；2026-12-31 查到約 149 件，超過時重跑即可
const ratingFixLimit = 1000

// ratingFixTarget 有限制級標籤、卻標成全年齡的索引文件
type ratingFixTarget struct {
	DocumentID string
	Key        nekomaid.ArtworkKey
	Title      string
}

// RunRatingFix 把有 R-18／R-18G 標籤、卻標成全年齡的作品改成 R18（issue 39）。
// dryRun 只列出清單；寫入只在 production 跑（理由同 RunForbiddenSync）。
func RunRatingFix(dryRun bool) {
	if !dryRun && !config.EnvConfig().IsProduction() {
		log.Logger().Info("Skip nekomaid rating fix outside production")
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Minute)
	defer cancel()

	es := client.GetElasticSearch(enum.ESDefault)
	if es == nil {
		log.Logger().Error("Nekomaid rating fix failed: elasticsearch client is not initialized")
		return
	}
	targets, err := findRatingFixTargets(ctx, es)
	if err != nil {
		log.Logger().Error("Load nekomaid rating fix targets failed", zap.Error(err))
		return
	}

	repo := nekomaidRepo.NewThumb480Repository()
	failed := 0
	for _, target := range targets {
		fields := []zap.Field{zap.String("site", string(target.Key.Site)), zap.String("author_id", target.Key.AuthorId),
			zap.String("artwork_id", target.Key.ArtworkId), zap.String("title", target.Title)}
		if dryRun {
			log.Logger().Info("Nekomaid rating fix target", fields...)
			continue
		}
		if err := fixRating(ctx, repo, es, target); err != nil {
			failed++
			log.Logger().Error("Nekomaid rating fix failed", append(fields, zap.Error(err))...)
			continue
		}
		log.Logger().Info("Nekomaid rating fixed", fields...)
	}
	log.Logger().Info("Nekomaid rating fix finished", zap.Bool("dry_run", dryRun), zap.Int("total", len(targets)), zap.Int("failed", failed))
}

// fixRating ES 最後才寫：清單是從 ES 查的，MySQL 失敗時下次重跑還找得到這件作品
func fixRating(ctx context.Context, repo *nekomaidRepo.Thumb480Repository, es *elasticsearch.Client, target ratingFixTarget) error {
	raw, err := repo.RawContent(target.Key)
	switch {
	case errors.Is(err, sql.ErrNoRows):
		// 只存在 ES 的舊文件，沒有 MySQL 資料要改
	case err != nil:
		return fmt.Errorf("load full_content: %w", err)
	default:
		updated, err := setContentField(raw, "is_r18", 1)
		if err != nil {
			return err
		}
		if err := repo.SaveR18(target.Key, updated); err != nil {
			return fmt.Errorf("save artwork: %w", err)
		}
	}
	if err := updateIndexedArtwork(ctx, es, target.DocumentID, map[string]any{"r18": true}); err != nil {
		return fmt.Errorf("update elasticsearch: %w", err)
	}
	return nil
}

func ratingFixQuery() map[string]any {
	return map[string]any{
		"size":    ratingFixLimit,
		"sort":    nekomaidDefaultSort(),
		"_source": []string{"from", "author_id", "artwork_id", "title", "tags"},
		"query": map[string]any{"bool": map[string]any{"filter": []any{
			map[string]any{"term": map[string]any{"r18": false}},
			map[string]any{"terms": map[string]any{"tags.keyword": r18Tags}},
		}}},
	}
}

func findRatingFixTargets(ctx context.Context, es *elasticsearch.Client) ([]ratingFixTarget, error) {
	resp, err := esRequest(es, ratingFixQuery(), func(body io.Reader) (*esapi.Response, error) {
		return es.Search(es.Search.WithContext(ctx), es.Search.WithIndex("nekomaid"), es.Search.WithBody(body))
	})
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	return parseRatingFixTargets(resp.Body)
}

func parseRatingFixTargets(body io.Reader) ([]ratingFixTarget, error) {
	var result struct {
		Hits struct {
			Hits []struct {
				ID     string `json:"_id"`
				Source struct {
					From      string   `json:"from"`
					AuthorId  any      `json:"author_id"`
					ArtworkId any      `json:"artwork_id"`
					Title     string   `json:"title"`
					Tags      []string `json:"tags"`
				} `json:"_source"`
			} `json:"hits"`
		} `json:"hits"`
	}
	decoder := json.NewDecoder(body)
	decoder.UseNumber() // 舊文件的 ID 可能存成數字，保留原樣再轉字串
	if err := decoder.Decode(&result); err != nil {
		return nil, err
	}
	targets := make([]ratingFixTarget, 0, len(result.Hits.Hits))
	for _, hit := range result.Hits.Hits {
		source := hit.Source
		if source.AuthorId == nil || source.ArtworkId == nil || !HasR18Tag(source.Tags) {
			continue
		}
		targets = append(targets, ratingFixTarget{
			DocumentID: hit.ID,
			Key: nekomaid.ArtworkKey{
				Site:      enum.NekomaidSite(strings.ToLower(source.From)),
				AuthorId:  fmt.Sprint(source.AuthorId),
				ArtworkId: fmt.Sprint(source.ArtworkId),
			},
			Title: source.Title,
		})
	}
	return targets, nil
}
