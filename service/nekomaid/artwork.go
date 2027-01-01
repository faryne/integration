package nekomaid

import (
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"

	"faryne.dev/model/entity/nekomaid"
	"faryne.dev/model/enum"
	nekomaidRepo "faryne.dev/repository/nekomaid"
	"faryne.dev/service/client"
	"faryne.dev/service/log"
	"faryne.dev/service/search"
	"go.uber.org/zap"
)

var ErrArtworkNotFound = errors.New("nekomaid artwork not found")

const artworkDetailCacheTTL = 50 * time.Minute

// 「其他相關作品」的件數由前端傳入；沒傳或不合理時用預設值，並限制上限避免查詢過大
const (
	defaultRecommendationSize = 12
	maxRecommendationSize     = 48
)

func normalizeRecommendationSize(size int) int {
	if size <= 0 {
		return defaultRecommendationSize
	}
	return min(size, maxRecommendationSize)
}

// GetArtworkDetail 取得單一作品、畫師與相關作品；recommendationSize 傳 0 時用預設件數，
// recommendationRating 是相關作品的分級（跟搜尋相同），空字串不限
func GetArtworkDetail(site, authorID, artworkID string, recommendationSize int, recommendationRating string) (*nekomaid.ArtworkDetailResponse, error) {
	site = strings.ToLower(strings.TrimSpace(site))
	authorID = strings.TrimSpace(authorID)
	artworkID = strings.TrimSpace(artworkID)
	if site == "tinami" && !strings.HasPrefix(artworkID, "ti") {
		artworkID = "ti" + artworkID
	}
	if site == "" || authorID == "" || artworkID == "" {
		return nil, ErrArtworkNotFound
	}

	// 禁抓檢查放在快取之前：剛被禁的作品不用等快取（50 分鐘）過期才消失
	forbidden, err := nekomaidRepo.NewForbiddenRepository().IsForbidden(enum.NekomaidSite(site), authorID, artworkID)
	if err != nil {
		return nil, fmt.Errorf("check forbidden nekomaid artwork: %w", err)
	}
	if forbidden {
		return nil, ErrArtworkNotFound
	}

	recommendationSize = normalizeRecommendationSize(recommendationSize)
	if _, ok := ratingR18[recommendationRating]; !ok {
		recommendationRating = ""
	}
	cacheKey := artworkDetailCacheKey(site, authorID, artworkID, recommendationSize, recommendationRating)
	if cached := getCachedArtworkDetail(cacheKey); cached != nil {
		return cached, nil
	}

	documentID := strings.Join([]string{site, authorID, artworkID}, "-")
	raw, rows, err := search.Search[nekomaid.ArtworkSearchResult, nekomaid.ArtworkSearchClearRow](
		"nekomaid",
		map[string]any{"query": map[string]any{"ids": map[string]any{"values": []string{documentID}}}},
		f,
	)
	if err != nil {
		return nil, fmt.Errorf("get nekomaid artwork: %w", err)
	}
	if raw == nil || len(rows) == 0 {
		return nil, ErrArtworkNotFound
	}

	// 檔案大小只是附加資訊，讀不到時照樣回傳作品
	key := nekomaid.ArtworkKey{Site: enum.NekomaidSite(site), AuthorId: authorID, ArtworkId: artworkID}
	if err := fillPhotoSizes(key, rows[0].Photos); err != nil {
		log.Logger().Warn("Load nekomaid photo sizes failed", zap.String("document_id", documentID), zap.Error(err))
	}
	artwork, err := signArtworkPhotos(rows[0])
	if err != nil {
		return nil, err
	}
	recommendations, err := getArtworkRecommendations(documentID, recommendationSize, recommendationRating)
	if err != nil {
		return nil, err
	}
	author, err := nekomaidRepo.NewNekomaidRepository().GetAuthor(enum.NekomaidSite(site), authorID)
	if err != nil {
		return nil, fmt.Errorf("get nekomaid author: %w", err)
	}
	response := &nekomaid.ArtworkDetailResponse{
		Artwork:         artwork,
		Author:          author,
		Recommendations: recommendations,
	}
	cacheArtworkDetail(cacheKey, response)
	return response, nil
}

// artworkDetailCacheKey 相關作品的件數與分級也算在內，條件不同的回應不能共用快取
func artworkDetailCacheKey(site, authorID, artworkID string, recommendationSize int, recommendationRating string) string {
	return strings.Join([]string{"nekomaid", "artwork", site, authorID, artworkID, strconv.Itoa(recommendationSize), recommendationRating}, ":")
}

func getCachedArtworkDetail(cacheKey string) *nekomaid.ArtworkDetailResponse {
	redisClient := client.GetRedis(enum.RedisDefault)
	if redisClient == nil {
		return nil
	}
	raw, err := redisClient.Get(cacheKey).Result()
	if err != nil || raw == "" {
		return nil
	}
	var response nekomaid.ArtworkDetailResponse
	if err := json.Unmarshal([]byte(raw), &response); err != nil {
		return nil
	}
	return &response
}

func cacheArtworkDetail(cacheKey string, response *nekomaid.ArtworkDetailResponse) {
	redisClient := client.GetRedis(enum.RedisDefault)
	if redisClient == nil {
		return
	}
	raw, err := json.Marshal(response)
	if err != nil {
		return
	}
	_ = redisClient.Set(cacheKey, string(raw), artworkDetailCacheTTL).Err()
}

// recommendationQuery 找相似的作品；有指定分級時由 ES 過濾，件數才補得滿
func recommendationQuery(documentID string, size int, rating string) map[string]any {
	query := map[string]any{"size": size}
	search.SetQuery(map[string]any{
		"more_like_this": map[string]any{
			"fields":        []string{"tags.keyword", "title.keyword", "author_id", "from"},
			"like":          []map[string]any{{"_index": "nekomaid", "_id": documentID}},
			"min_term_freq": 1,
		},
	}, true, query)
	if r18, ok := ratingR18[rating]; ok {
		search.SetQuery(map[string]any{"term": map[string]any{"r18": r18}}, true, query)
	}
	return query
}

func getArtworkRecommendations(documentID string, size int, rating string) ([]nekomaid.ArtworkSearchClearRow, error) {
	_, rows, err := search.Search[nekomaid.ArtworkSearchResult, nekomaid.ArtworkSearchClearRow]("nekomaid", recommendationQuery(documentID, size, rating), f)
	if err != nil {
		return nil, fmt.Errorf("get nekomaid recommendations: %w", err)
	}
	for i := range rows {
		rows[i], err = signArtworkPhotos(rows[i])
		if err != nil {
			return nil, err
		}
	}
	return rows, nil
}

func signArtworkPhotos(artwork nekomaid.ArtworkSearchClearRow) (nekomaid.ArtworkSearchClearRow, error) {
	artwork.From = strings.ToLower(artwork.From)
	for i := range artwork.Photos {
		signedURL, err := artworkURLSigner.sign(artwork.Photos[i].Url)
		if err != nil {
			return artwork, err
		}
		artwork.Photos[i].Url = signedURL
	}
	return artwork, nil
}
