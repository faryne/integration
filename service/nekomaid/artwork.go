package nekomaid

import (
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"faryne.dev/model/entity/nekomaid"
	"faryne.dev/model/enum"
	nekomaidRepo "faryne.dev/repository/nekomaid"
	"faryne.dev/service/client"
	"faryne.dev/service/search"
)

var ErrArtworkNotFound = errors.New("nekomaid artwork not found")

const artworkDetailCacheTTL = 50 * time.Minute

// artworkRecommendationSize 作品頁「其他相關作品」的件數，網頁版與 App 共用
const artworkRecommendationSize = 12

func GetArtworkDetail(site, authorID, artworkID string) (*nekomaid.ArtworkDetailResponse, error) {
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

	cacheKey := artworkDetailCacheKey(site, authorID, artworkID)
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

	artwork, err := signArtworkPhotos(rows[0])
	if err != nil {
		return nil, err
	}
	recommendations, err := getArtworkRecommendations(documentID)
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

func artworkDetailCacheKey(site, authorID, artworkID string) string {
	return strings.Join([]string{"nekomaid", "artwork", site, authorID, artworkID}, ":")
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

func getArtworkRecommendations(documentID string) ([]nekomaid.ArtworkSearchClearRow, error) {
	query := map[string]any{
		"size": artworkRecommendationSize,
		"query": map[string]any{
			"more_like_this": map[string]any{
				"fields":        []string{"tags.keyword", "title.keyword", "author_id", "from"},
				"like":          []map[string]any{{"_index": "nekomaid", "_id": documentID}},
				"min_term_freq": 1,
			},
		},
	}
	_, rows, err := search.Search[nekomaid.ArtworkSearchResult, nekomaid.ArtworkSearchClearRow]("nekomaid", query, f)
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
