package av

import (
	"cmp"
	"math/rand/v2"
	"slices"
	"strings"

	avEntity "faryne.dev/model/entity/opendata/av"
)

// 找配菜排牌：從候選片挑出一輪。純函式，隨機來源由呼叫端給

// deckCandidate 一部候選片；follow 是它來自哪一筆追蹤（空字串代表不是）
type deckCandidate struct {
	video  avEntity.RawVideo
	follow string
}

type scoredCandidate struct {
	deckCandidate
	score float64
	label string
}

// deckPlayable 能不能放進找配菜：有封面、有出演名單、能播放（有官方番號），而且不是總集編
func deckPlayable(v avEntity.RawVideo) bool {
	return v.Thumb != "" && strings.TrimSpace(v.MakerNo) != "" &&
		len(distinctValues(v.Actresses)) > 0 && !slices.Contains(v.Tags, compilationTag)
}

// deckHand 排牌中的一輪
type deckHand struct {
	cards     []avEntity.JoyuDeckCard
	used      map[string]bool
	actresses map[string]int
}

func (h *deckHand) add(v avEntity.RawVideo, reason avEntity.JoyuDeckReason) bool {
	no := strings.ToLower(v.No)
	cast := distinctValues(v.Actresses)
	if h.used[no] || slices.ContainsFunc(cast, func(name string) bool { return h.actresses[name] >= deckActressMax }) {
		return false
	}
	h.used[no] = true
	for _, name := range cast {
		h.actresses[name]++
	}
	h.cards = append(h.cards, avEntity.JoyuDeckCard{Video: fVideo(v), Reason: reason})
	return true
}

// pickDeck liked 是照口味找來的候選（追蹤、常喜歡的女優、標籤），random 是隨機的；exclude 是不能出現的番號（小寫）。
// 照口味的最多 deckTasteSize 張，其餘與不夠的用隨機片補；第一張固定是照口味的
func pickDeck(liked, random []deckCandidate, exclude map[string]bool, profile tasteProfile, rng *rand.Rand) []avEntity.JoyuDeckCard {
	hand := deckHand{used: map[string]bool{}, actresses: map[string]int{}, cards: make([]avEntity.JoyuDeckCard, 0, deckSize)}
	for no := range exclude {
		hand.used[no] = true
	}

	var scored []scoredCandidate
	for _, c := range slices.Concat(liked, random) {
		if !deckPlayable(c.video) {
			continue
		}
		bonus := 0.0
		if c.follow != "" {
			bonus = deckFollowBonus
		}
		score, label := profile.score(c.video, bonus)
		// 追蹤的一律算；其他要真的合口味，而且說得出理由
		if c.follow != "" || (score > 0 && label != "") {
			scored = append(scored, scoredCandidate{c, score + rng.Float64()*deckJitter, label})
		}
	}
	// 同一部片可能從好幾個來源來，追蹤的加過分、排在前面，會先被選走
	slices.SortStableFunc(scored, func(a, b scoredCandidate) int { return cmp.Compare(b.score, a.score) })
	follows := 0
	labels := map[string]int{}
	followed := map[string]bool{}
	for _, c := range scored {
		if c.follow != "" {
			followed[strings.ToLower(c.video.No)] = true
		}
	}
	for _, c := range scored {
		if len(hand.cards) == deckTasteSize {
			break
		}
		if c.follow != "" {
			if follows < deckFollowMax && hand.add(c.video, avEntity.JoyuDeckReason{Type: avEntity.DeckReasonFollow, Label: c.follow}) {
				follows++
			}
			continue
		}
		// 追蹤的額度滿了，也不能換成別的理由再混進來
		if followed[strings.ToLower(c.video.No)] || labels[c.label] >= deckLabelMax {
			continue
		}
		if hand.add(c.video, avEntity.JoyuDeckReason{Type: avEntity.DeckReasonTaste, Label: c.label}) {
			labels[c.label]++
		}
	}

	tasteCount := len(hand.cards)
	filler := avEntity.JoyuDeckReason{Type: avEntity.DeckReasonExplore}
	if tasteCount == 0 {
		filler.Type = avEntity.DeckReasonNone
	}
	for _, i := range rng.Perm(len(random)) {
		if len(hand.cards) == deckSize {
			break
		}
		if v := random[i].video; deckPlayable(v) {
			hand.add(v, filler)
		}
	}

	if tasteCount > 0 {
		first := rng.IntN(tasteCount)
		hand.cards[0], hand.cards[first] = hand.cards[first], hand.cards[0]
		rest := hand.cards[1:]
		rng.Shuffle(len(rest), func(i, j int) { rest[i], rest[j] = rest[j], rest[i] })
	}
	return hand.cards
}
