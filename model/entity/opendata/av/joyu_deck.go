package av

// 找配菜每張牌的推薦理由（joyu）；畫面上的文案由前端決定
const (
	DeckReasonFollow  = "follow"  // 來自追蹤，Label 是追蹤的名稱
	DeckReasonTaste   = "taste"   // 合口味，Label 是最主要的女優、標籤、系列或發售商
	DeckReasonExplore = "explore" // 換個口味，沒有 Label
	DeckReasonNone    = ""        // 還沒有資料可以推薦，純隨機
)

type JoyuDeckReason struct {
	Type  string `json:"type"`
	Label string `json:"label"`
}

// JoyuDeckCard 找配菜的一張牌
type JoyuDeckCard struct {
	Video  CleanVideo     `json:"video"`
	Reason JoyuDeckReason `json:"reason"`
}
