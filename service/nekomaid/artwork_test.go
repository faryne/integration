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
	if artworkDetailCacheKey("pixiv", "1", "2", 12, "") == artworkDetailCacheKey("pixiv", "1", "2", 24, "") {
		t.Fatal("cache key should differ by recommendation size")
	}
}

// 只有指定分級時才過濾；不指定時跟原本一樣，舊版 App 不受影響
func TestRecommendationQueryRating(t *testing.T) {
	for rating, want := range map[string]int{"": 1, "1": 1, "2": 2, "3": 2} {
		if got := len(mustOf(recommendationQuery("pixiv-1-2", 12, rating))); got != want {
			t.Fatalf("rating %q has %d conditions, want %d", rating, got, want)
		}
	}
	if artworkDetailCacheKey("pixiv", "1", "2", 12, "") == artworkDetailCacheKey("pixiv", "1", "2", 12, "2") {
		t.Fatal("cache key should differ by recommendation rating")
	}
}
