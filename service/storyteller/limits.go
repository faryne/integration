package storyteller

import (
	"math"

	storytellerModel "faryne.dev/model/entity/storyteller"
)

// ============================================================================
// 帳號配額常數——所有跟「省資源、之後做付費方案分層」有關的帳號層級用量上限
// 都集中放在這個檔案。要調整免費額度，或之後加付費方案的額度，都從這裡改，
// 不要把類似的數字散落到別的檔案裡（單次請求層級的限制，例如單張圖片大小、
// 一次最多上傳幾個檔案，維持放在各自的檔案，那些不是帳號配額，是規格限制）。
//
// 命名用 Free 前綴，不是現在就要做多方案分層——目前只有一種帳號類型——而是
// 先把命名空間留好：之後如果真的要做付費方案，加一組 ProXxx 常數就好，不用
// 回頭把 Free 前綴拿掉、到處改名。
// ============================================================================

const (
	// FreeMaxProjects 是免費帳號能建立的專案數量上限。CreateProject 會在建立
	// 前檢查目前的專案數，達到上限就擋下來。（實際檢查讀 quotaFor，見下方。）
	FreeMaxProjects = 3

	// FreeMaxProjectAssetCount 是「每個專案」底下能上傳的資產（Asset）數量
	// 上限。跟 FreeMaxProjectStorageBytes 是同一組保護：光看容量沒辦法擋
	// 「上傳一堆很小的檔案」這種情況，兩個一起檢查。
	FreeMaxProjectAssetCount = 100

	// FreeMaxProjectStorageBytes 是「每個專案」底下所有 Asset 檔案大小加總
	// 的上限，直接用 storyteller_assets.file_size 加總，不用另外量測。
	//
	// 這裡刻意只做「每專案」上限，不做「帳號總量」——帳號實際上限是
	// FreeMaxProjects * FreeMaxProjectStorageBytes 這兩個常數相乘出來的結果，
	// 不需要另外再查一次「這個使用者全部專案的 asset 加總」。
	FreeMaxProjectStorageBytes = 100 * 1024 * 1024 // 100 MB

	// ------------------------------------------------------------------
	// 以下是已經規劃、但這一輪刻意不啟用的額度——先把常數跟設計意圖留在這裡，
	// 之後真的要做的時候直接找這個檔案接上邏輯即可，不用重新設計放哪裡。
	// 目前沒有任何程式碼讀取這兩個常數。
	// ------------------------------------------------------------------

	// FreeVersionHistoryRetentionDays 免費帳號的 Story／Lore 版本歷史只保留
	// 最近幾天，尚未啟用（目前所有帳號的版本歷史都是無限期保留，沒有任何清除
	// 機制）。啟用時需要一支排程去刪除或封存超過保留期的 StoryVersion／
	// LoreVersion，這裡只先訂數字卡位，還沒有對應的清除邏輯。
	FreeVersionHistoryRetentionDays = 30

	// FreeMCPRateLimitPerMinute 免費帳號透過 MCP tool 呼叫的每分鐘次數上限，
	// 尚未啟用（目前 MCP 呼叫完全沒有 rate limit）。啟用時需要在
	// controller/storytellermcp 或更底層的 middleware 加一層計數器（例如
	// Redis token bucket），這裡只先訂數字卡位。
	FreeMCPRateLimitPerMinute = 5

	// FreeMaxProfiles 是免費帳號能建立的「額外筆名」數量上限，不含帳號本人身份。
	FreeMaxProfiles = 3
)

// AccountQuota 是「某個帳號實際適用」的配額組。所有檢查點一律透過 quotaFor(userID)
// 取數字，不要直接讀 FreeXxx 常數——不然不設限帳號會在漏改的那個檢查點被擋下來。
// 欄位型別跟各檢查點比對的計數型別一致（筆數 int64、容量 uint64），省掉到處轉型。
type AccountQuota struct {
	MaxProjects            int64
	MaxProjectAssetCount   int64
	MaxProjectStorageBytes uint64
	MaxProfiles            int64
}

// 不設限帳號用的「實質無上限」數字。不用 0／-1 之類的特殊值，是為了讓後端檢查點
// 與前端（current >= max 就停用按鈕）都不必另外寫「無上限」分支；容量取 1 PB，
// 落在 JS Number 安全整數範圍內，前端照常做減法不會失真。
const (
	unlimitedCount        = math.MaxInt32
	unlimitedStorageBytes = 1 << 50
)

// AccountPlan 是帳號的方案等級，配額一律由方案決定。
type AccountPlan string

const (
	PlanFree      AccountPlan = "free"
	PlanUnlimited AccountPlan = "unlimited"
)

// planQuotas 是各方案的配額表。之後加付費方案：補一個 AccountPlan 常數、一組 ProXxx
// 常數、這裡加一列，檢查點完全不用動。
var planQuotas = map[AccountPlan]AccountQuota{
	PlanFree:      {FreeMaxProjects, FreeMaxProjectAssetCount, FreeMaxProjectStorageBytes, FreeMaxProfiles},
	PlanUnlimited: {unlimitedCount, unlimitedCount, unlimitedStorageBytes, unlimitedCount},
}

// unlimitedUserIDs 是不受任何帳號配額限制的帳號（storyteller_users.user_id）。
// 目前只有站長本人；要再加人直接補在這裡。
var unlimitedUserIDs = map[uint64]bool{1: true}

// planFor 決定帳號屬於哪個方案，是「方案從哪來」的唯一出口。目前只有寫死名單。
//
// 規劃中的方向（未定案）：這支抽成 repository 方法，改查 account_plan（每個帳號
// 用哪個方案＋開始／結束時間）；planQuotas 也改由 plan 資料表提供各方案配額。
func planFor(userID uint64) AccountPlan {
	if unlimitedUserIDs[userID] {
		return PlanUnlimited
	}
	return PlanFree
}

// quotaFor 回傳這個帳號適用的配額。方案刻意不開成參數讓呼叫端傳——由帳號自己
// 推導，檢查點才不會有「忘了先查方案、結果被當成免費帳號」的漏洞。
func quotaFor(userID uint64) AccountQuota { return planQuotas[planFor(userID)] }

// AccountLimits 給 GET /storyteller/limits 用：把目前使用者用得到的配額數字跟
// 目前用量（僅專案數，帳號層級的部分）一次組好回傳。每個專案各自的
// asset_count／asset_storage_bytes_used 已經在 Project() 的回傳裡，這裡不重複
// 查，避免使用者專案一多，這支要一次查完所有專案用量而變慢。
func (s *Service) AccountLimits(userID uint64) (*storytellerModel.AccountLimitsOutput, error) {
	projectCount, err := s.repo.ProjectCount(userID)
	if err != nil {
		return nil, err
	}
	profileCount, err := s.repo.AuthorProfileCount(userID)
	if err != nil {
		return nil, err
	}
	quota := quotaFor(userID)
	return &storytellerModel.AccountLimitsOutput{
		MaxProjects:            int(quota.MaxProjects),
		CurrentProjects:        projectCount,
		MaxProjectAssetCount:   int(quota.MaxProjectAssetCount),
		MaxProjectStorageBytes: int64(quota.MaxProjectStorageBytes),
		MaxProfiles:            int(quota.MaxProfiles),
		CurrentProfiles:        profileCount,
	}, nil
}
