package nekomaid

import "testing"

func TestNormalizeRecommendationSize(t *testing.T) {
	for input, want := range map[int]int{-1: 12, 0: 12, 6: 6, 24: 24, 48: 48, 1000: 48} {
		if got := normalizeRecommendationSize(input); got != want {
			t.Fatalf("size %d = %d, want %d", input, got, want)
		}
	}
}

// 不同件數不能共用快取，否則會拿到別的版面要的件數
func TestArtworkDetailCacheKeyIncludesRecommendationSize(t *testing.T) {
	if artworkDetailCacheKey("pixiv", "1", "2", 12) == artworkDetailCacheKey("pixiv", "1", "2", 24) {
		t.Fatal("cache key should differ by recommendation size")
	}
}
