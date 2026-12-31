package av

import avEntity "faryne.dev/model/entity/opendata/av"

// 找配菜推薦的所有可調數字。規格與試算見 https://github.com/faryne/integration/issues/32

// 每部片的分數：一部只取一個，優先順序是片單 → 播放 → 跳過 → 點開
const (
	pointsWant    = 2.0
	pointsWatched = 1.0 // 看過、沒評分
	pointsPlay    = 2.0
	pointsSkip    = -1.0
	pointsOpen    = 0.5
)

// pointsByRating 看過並評分 1～5 星
var pointsByRating = map[int]float64{5: 4, 4: 3, 3: 1, 2: -1, 1: -3}

const (
	// tasteVideoLimit 只看最近有紀錄的幾部
	tasteVideoLimit = 500
	// tasteHalfLifeDays 每過這麼多天，影響力減半
	tasteHalfLifeDays = 180.0
	// tasteSmoothing 越大越需要多部片佐證，才算得上口味
	tasteSmoothing = 3.0
	// tasteMaxCast 出演超過幾人就不計女優（大共演、合輯）
	tasteMaxCast = 4
	// deckSignalLimit 每人最多讀幾筆行為紀錄（最近的）
	deckSignalLimit = 5000
)

// 影片得分裡各種項目的權重
const (
	weightActress = 1.5
	weightTag     = 1.0
	weightSeries  = 1.0
	weightMaker   = 0.5
	// deckFollowBonus 來自追蹤的片額外加分（還沒除以項目數的平方根）
	deckFollowBonus = 1.5
	// deckJitter 加一點隨機，同分的片每次順序才會不同
	deckJitter = 0.05
)

// 一輪怎麼排
const (
	deckSize       = 15
	deckTasteSize  = 11 // 照口味的張數，其餘換口味
	deckFollowMax  = 5  // 照口味的裡面，來自追蹤的最多幾張
	deckLabelMax   = 6  // 照口味的裡面，同一個理由最多幾張，免得整輪都是同一種
	deckActressMax = 2  // 同一位女優最多幾張
	deckSkipDays   = 90 // 跳過後幾天內不再出現
)

// 候選片從哪裡來、各取幾部
const (
	deckRecentDays     = 180 // 標籤與隨機來源只看近幾天配信的
	deckFollowPick     = 5   // 每輪隨機抽幾筆追蹤
	deckFollowVideos   = 20
	deckActressPick    = 3 // 口味最高、還沒追蹤的女優幾位
	deckActressVideos  = 20
	deckTagPick        = 8 // 口味最高的標籤幾個
	deckTagVideos      = 100
	deckRandomVideos   = 400 // 同時當口味計算的對照組
	deckSearchParallel = 4
)

// compilationTag 總集編不推
const compilationTag = "ベスト・総集編"

// formatTags 規格、通路類的標籤，看不出口味
var formatTags = map[string]bool{
	"ハイビジョン": true, "4K": true, "60fps": true, "独占配信": true, "配信限定": true, "単体作品": true, "新作": true,
	"VR専用": true, "ハイクオリティVR": true, "8KVR": true, "AIリマスター版": true, "サンプル動画": true,
	"4時間以上作品": true, "16時間以上作品": true, "セット商品": true, "期間限定セール": true, "DVDトースター": true,
	"ギリモザ": true, "デジモ": true, compilationTag: true,
}

// signalPoints 行為的分數，前面的優先
var signalPoints = []struct {
	action string
	points float64
}{
	{avEntity.VideoSignalPlay, pointsPlay},
	{avEntity.VideoSignalSkip, pointsSkip},
	{avEntity.VideoSignalOpen, pointsOpen},
}
