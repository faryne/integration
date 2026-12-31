package av

import (
	"fmt"
	"math/rand/v2"
	"testing"

	avEntity "faryne.dev/model/entity/opendata/av"
)

func deckVideos(prefix string, n int, tags ...string) []avEntity.RawVideo {
	out := make([]avEntity.RawVideo, n)
	for i := range out {
		out[i] = tagged(fmt.Sprintf("%s%d", prefix, i), tags...)
	}
	return out
}

func countReasons(t *testing.T, cards []avEntity.JoyuDeckCard) map[string]int {
	t.Helper()
	seen, reasons := map[string]bool{}, map[string]int{}
	for _, c := range cards {
		if seen[c.Video.No] {
			t.Errorf("%s 重複", c.Video.No)
		}
		seen[c.Video.No] = true
		reasons[c.Reason.Type]++
	}
	return reasons
}

func testRng() *rand.Rand { return rand.New(rand.NewPCG(1, 2)) }

func likedTaste() tasteProfile {
	samples := []tasteSample{{video: tagged("seen", "喜歡"), points: 4, weight: 1}}
	for _, v := range deckVideos("bg", 30, "其他") {
		samples = append(samples, tasteSample{video: v, weight: 1})
	}
	return buildTaste(samples)
}

// 什麼資料都沒有：全部隨機、不給理由
func TestPickDeckNoData(t *testing.T) {
	cards := pickDeck(nil, asCandidates(deckVideos("r", 40), ""), nil, tasteProfile{}, testRng())
	if got := countReasons(t, cards); got[avEntity.DeckReasonNone] != deckSize || len(got) != 1 {
		t.Errorf("got %v", got)
	}
}

func TestPickDeckMix(t *testing.T) {
	liked := append(asCandidates(deckVideos("f", 20), "某女優"), asCandidates(deckVideos("t", 20, "喜歡"), "")...)
	cards := pickDeck(liked, asCandidates(deckVideos("r", 40), ""), nil, likedTaste(), testRng())
	got := countReasons(t, cards)
	if len(cards) != deckSize || got["follow"] != deckFollowMax || got["taste"] != deckTasteSize-deckFollowMax || got["explore"] != deckSize-deckTasteSize {
		t.Errorf("got %v", got)
	}
	if first := cards[0].Reason.Type; first == "explore" {
		t.Error("第一張要是照口味的")
	}
	for _, c := range cards {
		if c.Reason.Type == "taste" && c.Reason.Label != "喜歡" {
			t.Errorf("理由不對：%v", c.Reason)
		}
	}
}

// 只有追蹤、還沒有片單：追蹤最多 5 張，其餘補隨機
func TestPickDeckOnlyFollows(t *testing.T) {
	cards := pickDeck(asCandidates(deckVideos("f", 20), "某女優"), asCandidates(deckVideos("r", 40), ""), nil, tasteProfile{}, testRng())
	if got := countReasons(t, cards); got["follow"] != deckFollowMax || got["explore"] != deckSize-deckFollowMax {
		t.Errorf("got %v", got)
	}
}

func TestPickDeckActressLimitAndExclude(t *testing.T) {
	same := deckVideos("s", 20)
	for i := range same {
		same[i].Actresses = []string{"同一位"}
	}
	random := deckVideos("r", 20)
	random[0].Thumb = ""
	random[1].MakerNo = " "
	random[2].Actresses = []string{""}
	random[3].Tags = []string{compilationTag}
	cards := pickDeck(asCandidates(same, "同一位"), asCandidates(random, ""), map[string]bool{"r4": true}, tasteProfile{}, testRng())
	if got := countReasons(t, cards); got["follow"] != deckActressMax || len(cards) != deckSize {
		t.Errorf("got %v", got)
	}
	for _, c := range cards {
		switch c.Video.No {
		case "r0", "r1", "r2", "r3", "r4":
			t.Errorf("%s 不該出現", c.Video.No)
		}
	}
}

// 片真的不夠時少發幾張，不能出錯
func TestPickDeckNotEnough(t *testing.T) {
	if got := len(pickDeck(nil, asCandidates(deckVideos("r", 3), ""), nil, tasteProfile{}, testRng())); got != 3 {
		t.Errorf("got %d", got)
	}
	if got := len(pickDeck(nil, nil, nil, tasteProfile{}, testRng())); got != 0 {
		t.Errorf("got %d", got)
	}
}

// 口味只有一種時，同一個理由也不能佔滿整輪
func TestPickDeckLabelLimit(t *testing.T) {
	cards := pickDeck(asCandidates(deckVideos("t", 40, "喜歡"), ""), asCandidates(deckVideos("r", 40), ""), nil, likedTaste(), testRng())
	if got := countReasons(t, cards); got["taste"] != deckLabelMax || len(cards) != deckSize {
		t.Errorf("got %v", got)
	}
}
