package storyteller

import (
	"database/sql/driver"
	"encoding/json"
	"fmt"
	"slices"
	"time"
)

type ProjectVisibility string

const (
	ProjectVisibilityPublic   ProjectVisibility = "public"
	ProjectVisibilityUnlisted ProjectVisibility = "unlisted"
	ProjectVisibilityPrivate  ProjectVisibility = "private"
)

type ProjectRating string

const (
	ProjectRatingGeneral    ProjectRating = "general"
	ProjectRatingGuidance   ProjectRating = "guidance"
	ProjectRatingRestricted ProjectRating = "restricted"
)

type ProjectCoverLayout string

const (
	ProjectCoverLayoutSplit     ProjectCoverLayout = "split"
	ProjectCoverLayoutImmersive ProjectCoverLayout = "immersive"
)

// ProjectCoverFocalPoint 是封面圖裁切時要保留的焦點，正規化座標（0～1，左上為原點），
// 不存像素——封面圖換解析度或裁切尺寸改變時都還能沿用同一個值。nil 代表使用者沒調過，
// 套用預設值（見 defaultProjectCoverFocalPoint，跟這次改版前寫死的 "center 32%" 一致）。
type ProjectCoverFocalPoint struct {
	X float64 `json:"x"`
	Y float64 `json:"y"`
}

// ProjectCoverSettings 是作品首頁／閱讀頁封面的顯示設定。
type ProjectCoverSettings struct {
	Layout     ProjectCoverLayout      `json:"layout,omitempty"`
	FocalPoint *ProjectCoverFocalPoint `json:"focal_point,omitempty"`
}

// ProjectDisplaySettings 是專案在作品首頁／閱讀頁的顯示設定，用一個 JSON 欄位承載，
// 之後要加其他跟「這個專案怎麼被 render」有關的選項，直接在這個結構體多加欄位即可，
// 不用再為了單一設定多開一支 migration。目前只有 Cover 這一組。
type ProjectDisplaySettings struct {
	Cover ProjectCoverSettings `json:"cover,omitempty"`
}

func (s ProjectDisplaySettings) Value() (driver.Value, error) {
	if s.Cover.Layout == "" && s.Cover.FocalPoint == nil {
		return nil, nil
	}
	data, err := json.Marshal(s)
	if err != nil {
		return nil, err
	}
	return data, nil
}

func (s *ProjectDisplaySettings) Scan(value any) error {
	*s = ProjectDisplaySettings{}
	if value == nil {
		return nil
	}
	var data []byte
	switch v := value.(type) {
	case []byte:
		data = v
	case string:
		data = []byte(v)
	default:
		return fmt.Errorf("cannot scan %T into ProjectDisplaySettings", value)
	}
	if len(data) == 0 {
		return nil
	}
	return json.Unmarshal(data, s)
}

// ProjectContentType 是故事（話）／冊的內容類型，建立時決定、不可變更。專案層級已沒有這個欄位
// （2026-09-21 移除）：同一個專案可以同時有文字故事與圖像作品（詳見
// DevelopDocuments/storyteller/漫畫插圖閱讀器.md）。
type ProjectContentType string

const (
	ProjectContentTypeText  ProjectContentType = "text"
	ProjectContentTypeImage ProjectContentType = "image"
)

type AssetType string

const (
	AssetTypeImage AssetType = "image"
	AssetTypeAudio AssetType = "audio"
	AssetTypeVideo AssetType = "video"
)

type SNSType string

const (
	SNSTypeX         SNSType = "x"
	SNSTypeFacebook  SNSType = "facebook"
	SNSTypeInstagram SNSType = "instagram"
	SNSTypeThreads   SNSType = "threads"
	SNSTypeWebsite   SNSType = "website"
	SNSTypePlurk     SNSType = "plurk"
	SNSTypeBahamut   SNSType = "bahamut"
	SNSTypeDiscord   SNSType = "discord"
	SNSTypeYouTube   SNSType = "youtube"
)

// SNSLinks maps an SNSType (or a user-supplied custom label) to its URI.
type SNSLinks map[string]string

// PublicSNSLinks 濾掉設成「僅自己」的連結，給公開身份輸出（作者頁、作品作者欄、追蹤清單）用
func (l SNSLinks) PublicSNSLinks(privateKeys []string) SNSLinks {
	if len(privateKeys) == 0 || len(l) == 0 {
		return l
	}
	out := make(SNSLinks, len(l))
	for key, value := range l {
		if !slices.Contains(privateKeys, key) {
			out[key] = value
		}
	}
	return out
}

// NormalizeSNSPrivateKeys 只留下 links 裡真的存在的 key（去重、保持穩定順序），
// 刪掉或改名的連結不會在 private keys 留下孤兒
func NormalizeSNSPrivateKeys(links SNSLinks, keys []string) StringList {
	out := StringList{}
	for _, key := range keys {
		if _, ok := links[key]; ok && !slices.Contains(out, key) {
			out = append(out, key)
		}
	}
	return out
}

func (l SNSLinks) Value() (driver.Value, error) {
	if l == nil {
		return nil, nil
	}
	data, err := json.Marshal(l)
	if err != nil {
		return nil, err
	}
	return data, nil
}

func (l *SNSLinks) Scan(value any) error {
	if value == nil {
		*l = nil
		return nil
	}
	var data []byte
	switch v := value.(type) {
	case []byte:
		data = v
	case string:
		data = []byte(v)
	default:
		return fmt.Errorf("cannot scan %T into SNSLinks", value)
	}
	if len(data) == 0 {
		*l = nil
		return nil
	}
	return json.Unmarshal(data, l)
}

type StoryStatus string

const (
	StoryStatusDraft     StoryStatus = "draft"
	StoryStatusCompleted StoryStatus = "completed"
)

type AgentProvider string

const (
	AgentProviderGrok       AgentProvider = "grok"
	AgentProviderOpenAI     AgentProvider = "openai"
	AgentProviderClaude     AgentProvider = "claude"
	AgentProviderGemini     AgentProvider = "gemini"
	AgentProviderOpenRouter AgentProvider = "openrouter"
	AgentProviderSelfHosted AgentProvider = "self_hosted"
)

type AgentModelOption struct {
	ID          uint64 `json:"id"`
	Name        string `json:"name"`
	Label       string `json:"label"`
	Description string `json:"description"`
	Price       string `json:"price"`
}

type AgentModelSyncInput struct {
	Name        string
	Label       string
	Description string
	Price       string
	Sort        int
}

type AgentProviderModels struct {
	Provider         AgentProvider      `json:"provider"`
	Label            string             `json:"label"`
	Models           []AgentModelOption `json:"models"`
	AllowCustomModel bool               `json:"allow_custom_model"`
}

type AgentRunMode string

const (
	AgentRunModeRewriteSelection   AgentRunMode = "rewrite_selection"
	AgentRunModeExpandSelection    AgentRunMode = "expand_selection"
	AgentRunModeTranslateSelection AgentRunMode = "translate_selection"
	AgentRunModeContinueChapter    AgentRunMode = "continue_chapter"
	AgentRunModeCustomSelection    AgentRunMode = "custom_selection"
)

type ChatMessageRole string

const (
	ChatMessageRoleSystem    ChatMessageRole = "system"
	ChatMessageRoleUser      ChatMessageRole = "user"
	ChatMessageRoleAssistant ChatMessageRole = "assistant"
)

type Project struct {
	ID          uint64            `gorm:"column:id;primaryKey" json:"id"`
	PublicID    string            `gorm:"column:public_id" json:"public_id"`
	UserID      uint64            `gorm:"column:user_id" json:"user_id,omitempty"`
	Name        string            `gorm:"column:name" json:"name"`
	Slug        string            `gorm:"column:slug" json:"slug"`
	Description string            `gorm:"column:description" json:"description"`
	Visibility  ProjectVisibility `gorm:"column:visibility" json:"visibility"`
	Rating      ProjectRating     `gorm:"column:rating" json:"rating"`
	Tags        string            `gorm:"column:tags" json:"-"`
	ShareToken  string            `gorm:"column:share_token" json:"share_token"`
	// CoverAssetID 是內部流水號，公開 JSON 不可帶出。
	CoverAssetID *uint64 `gorm:"column:cover_asset_id" json:"-"`
	// DisplaySettings 存作品首頁／閱讀頁的顯示設定（見 ProjectDisplaySettings）；不直接對外輸出，
	// 公開 JSON 一律走 ProjectOutput 攤平出來的 CoverLayout／CoverFocalPoint。
	DisplaySettings ProjectDisplaySettings `gorm:"column:display_settings" json:"-"`
	DeletedAt       *time.Time             `gorm:"column:deleted_at" json:"deleted_at"`
	IsDeleted       bool                   `gorm:"column:is_deleted" json:"-"`
	// DeleteReason 是內部處置的理由 slug（見 moderation.go）；NULL＝使用者自己刪的
	DeleteReason *string   `gorm:"column:delete_reason" json:"-"`
	CreatedAt    time.Time `gorm:"column:created_at" json:"created_at"`
	UpdatedAt    time.Time `gorm:"column:updated_at" json:"updated_at"`
}

// defaultProjectCoverFocalPoint 是沒設定過焦點時套用的位置，跟這次改版前寫死的
// "center 32%" 一致，確保沒調整過封面的舊資料／新專案顯示結果不變。
var defaultProjectCoverFocalPoint = ProjectCoverFocalPoint{X: 0.5, Y: 0.32}

// CoverLayoutOrDefault／CoverFocalPointOrDefault 統一補上預設值，呼叫端（輸出組裝、
// 前端渲染）不用各自重複「沒設定時要 fallback 成什麼」的邏輯。
func (s ProjectDisplaySettings) CoverLayoutOrDefault() ProjectCoverLayout {
	if s.Cover.Layout == "" {
		return ProjectCoverLayoutSplit
	}
	return s.Cover.Layout
}

func (s ProjectDisplaySettings) CoverFocalPointOrDefault() ProjectCoverFocalPoint {
	if s.Cover.FocalPoint == nil {
		return defaultProjectCoverFocalPoint
	}
	return *s.Cover.FocalPoint
}

func (Project) TableName() string { return "storyteller_projects" }

// AssetMetadata 存媒體類型各自不同的補充資訊。第一版 image 會寫入 width/height；
// 未來 audio/video 可以加 duration_seconds、codec 等，不需要一直替 assets 表加 nullable 欄位。
type AssetMetadata map[string]any

func (m AssetMetadata) Value() (driver.Value, error) {
	if m == nil {
		return nil, nil
	}
	data, err := json.Marshal(m)
	if err != nil {
		return nil, err
	}
	return data, nil
}

func (m *AssetMetadata) Scan(value any) error {
	if value == nil {
		*m = nil
		return nil
	}
	var data []byte
	switch v := value.(type) {
	case []byte:
		data = v
	case string:
		data = []byte(v)
	default:
		return fmt.Errorf("cannot scan %T into AssetMetadata", value)
	}
	if len(data) == 0 {
		*m = nil
		return nil
	}
	return json.Unmarshal(data, m)
}

type Asset struct {
	ID               uint64        `gorm:"column:id;primaryKey" json:"id"`
	PublicID         string        `gorm:"column:public_id" json:"public_id"`
	UserID           uint64        `gorm:"column:user_id" json:"user_id"`
	ProjectID        uint64        `gorm:"column:project_id" json:"project_id"`
	CollectionID     *uint64       `gorm:"column:collection_id" json:"collection_id"`
	AssetType        AssetType     `gorm:"column:asset_type" json:"asset_type"`
	MimeType         string        `gorm:"column:mime_type" json:"mime_type"`
	FileExt          string        `gorm:"column:file_ext" json:"file_ext"`
	FileSize         uint64        `gorm:"column:file_size" json:"file_size"`
	Metadata         AssetMetadata `gorm:"column:metadata;type:json" json:"metadata"`
	S3Key            string        `gorm:"column:s3_key" json:"-"`
	OriginalFilename string        `gorm:"column:original_filename" json:"original_filename"`
	Title            string        `gorm:"column:title" json:"title"`
	AltText          string        `gorm:"column:alt_text" json:"alt_text"`
	Description      string        `gorm:"column:description" json:"description"`
	IsDeleted        bool          `gorm:"column:is_deleted" json:"-"`
	DeletedAt        *time.Time    `gorm:"column:deleted_at" json:"-"`
	CreatedAt        time.Time     `gorm:"column:created_at" json:"created_at"`
	UpdatedAt        time.Time     `gorm:"column:updated_at" json:"updated_at"`
}

func (Asset) TableName() string { return "storyteller_assets" }

type AssetCollection struct {
	ID          uint64     `gorm:"column:id;primaryKey" json:"id"`
	PublicID    string     `gorm:"column:public_id" json:"public_id"`
	ProjectID   uint64     `gorm:"column:project_id" json:"project_id"`
	Name        string     `gorm:"column:name" json:"name"`
	Description *string    `gorm:"column:description" json:"description"`
	Sort        int        `gorm:"column:sort" json:"sort"`
	IsDeleted   bool       `gorm:"column:is_deleted" json:"-"`
	DeletedAt   *time.Time `gorm:"column:deleted_at" json:"-"`
	CreatedAt   time.Time  `gorm:"column:created_at" json:"created_at"`
	UpdatedAt   time.Time  `gorm:"column:updated_at" json:"updated_at"`
}

func (AssetCollection) TableName() string { return "storyteller_asset_collections" }

type LoreCollection struct {
	ID          uint64     `gorm:"column:id;primaryKey" json:"id"`
	PublicID    string     `gorm:"column:public_id" json:"public_id"`
	ProjectID   uint64     `gorm:"column:project_id" json:"project_id"`
	Name        string     `gorm:"column:name" json:"name"`
	Description *string    `gorm:"column:description" json:"description"`
	Sort        int        `gorm:"column:sort" json:"sort"`
	IsDeleted   bool       `gorm:"column:is_deleted" json:"-"`
	DeletedAt   *time.Time `gorm:"column:deleted_at" json:"-"`
	CreatedAt   time.Time  `gorm:"column:created_at" json:"created_at"`
	UpdatedAt   time.Time  `gorm:"column:updated_at" json:"updated_at"`
}

func (LoreCollection) TableName() string { return "storyteller_lore_collections" }

type AssetReference struct {
	ID              uint64    `gorm:"column:id;primaryKey" json:"id"`
	AssetID         uint64    `gorm:"column:asset_id" json:"asset_id"`
	TargetType      string    `gorm:"column:target_type" json:"target_type"`
	TargetID        uint64    `gorm:"column:target_id" json:"target_id"`
	TargetVersionID *uint64   `gorm:"column:target_version_id" json:"target_version_id"`
	ReferenceKey    string    `gorm:"column:reference_key" json:"reference_key"`
	CreatedAt       time.Time `gorm:"column:created_at" json:"created_at"`
	UpdatedAt       time.Time `gorm:"column:updated_at" json:"updated_at"`
}

func (AssetReference) TableName() string { return "storyteller_asset_references" }

type Agent struct {
	ID            uint64     `gorm:"column:id;primaryKey" json:"id"`
	UserID        uint64     `gorm:"column:user_id" json:"user_id"`
	Name          string     `gorm:"column:name" json:"name"`
	DefaultPrompt string     `gorm:"column:default_prompt" json:"default_prompt"`
	IsDeleted     bool       `gorm:"column:is_deleted" json:"is_deleted"`
	DeletedAt     *time.Time `gorm:"column:deleted_at" json:"deleted_at"`
	CreatedAt     time.Time  `gorm:"column:created_at" json:"created_at"`
	UpdatedAt     time.Time  `gorm:"column:updated_at" json:"updated_at"`
}

func (Agent) TableName() string { return "storyteller_agents" }

type ProviderAPIKey struct {
	ID              uint64        `gorm:"column:id;primaryKey" json:"id"`
	UserID          uint64        `gorm:"column:user_id" json:"user_id"`
	Provider        AgentProvider `gorm:"column:provider" json:"provider"`
	Label           string        `gorm:"column:label" json:"label"`
	Endpoint        string        `gorm:"column:endpoint" json:"endpoint"`
	APIKeyEncrypted string        `gorm:"column:api_key_encrypted" json:"-"`
	APIKeyDataKey   string        `gorm:"column:api_key_data_key" json:"-"`
	APIKeyKeyID     string        `gorm:"column:api_key_key_id" json:"-"`
	LastTestedAt    *time.Time    `gorm:"column:last_tested_at" json:"last_tested_at"`
	LastTestOK      *bool         `gorm:"column:last_test_ok" json:"last_test_ok"`
	IsDeleted       bool          `gorm:"column:is_deleted" json:"is_deleted"`
	DeletedAt       *time.Time    `gorm:"column:deleted_at" json:"deleted_at"`
	CreatedAt       time.Time     `gorm:"column:created_at" json:"created_at"`
	UpdatedAt       time.Time     `gorm:"column:updated_at" json:"updated_at"`
}

func (ProviderAPIKey) TableName() string { return "storyteller_provider_apikeys" }

// ProviderAPIKeyModel 是 self_hosted 金鑰底下的常用模型名稱清單。自架服務沒有
// 官方型錄，所以只保存使用者實際會貼進 API 的 model name。這張表用真刪
// （見 Repository.DeleteProviderAPIKeyModel），不需要保留歷史，所以沒有
// is_deleted/deleted_at 這組軟刪欄位——刪掉的名字直接消失，唯一鍵也不用
// 額外把 is_deleted 併進去繞開 MySQL 沒有 partial unique index 的限制。
type ProviderAPIKeyModel struct {
	ID               uint64    `gorm:"column:id;primaryKey" json:"id"`
	ProviderAPIKeyID uint64    `gorm:"column:provider_apikey_id" json:"provider_apikey_id"`
	Name             string    `gorm:"column:name" json:"name"`
	Sort             int       `gorm:"column:sort" json:"sort"`
	CreatedAt        time.Time `gorm:"column:created_at" json:"created_at"`
	UpdatedAt        time.Time `gorm:"column:updated_at" json:"updated_at"`
}

func (ProviderAPIKeyModel) TableName() string {
	return "storyteller_provider_apikey_models"
}

// AgentUsageLog 記錄每一次 Agent 執行實際使用的 API Key 與 token 用量，
// provider/model_name/price 都是執行當下的快照，不會隨著 Agent、Key 或價目表
// 之後的變更而改變——歷史帳目要反映「當時」的實際花費，不能因為價目表後來調整
// 就跟著變動，見 AgentModelPrice 的說明。
type AgentUsageLog struct {
	ID               uint64        `gorm:"column:id;primaryKey" json:"id"`
	UserID           uint64        `gorm:"column:user_id" json:"user_id"`
	ProviderAPIKeyID uint64        `gorm:"column:provider_apikey_id" json:"provider_apikey_id"`
	ChatID           uint64        `gorm:"column:chat_id" json:"chat_id"`
	Provider         AgentProvider `gorm:"column:provider" json:"provider"`
	ModelName        string        `gorm:"column:model_name" json:"model_name"`
	InputTokens      int           `gorm:"column:input_tokens" json:"input_tokens"`
	OutputTokens     int           `gorm:"column:output_tokens" json:"output_tokens"`
	TotalTokens      int           `gorm:"column:total_tokens" json:"total_tokens"`
	// Price 是執行當下查到的單價快照（每 token 美金，JSON 字串，格式沿用
	// storyteller_agent_models.price 的 OpenRouter schema）；self_hosted／
	// openrouter 自訂 model 名稱或查不到價格的情況維持 nil，不猜成本。
	Price     *string   `gorm:"column:price" json:"-"`
	CreatedAt time.Time `gorm:"column:created_at" json:"created_at"`
}

func (AgentUsageLog) TableName() string { return "storyteller_agent_usage_logs" }

type AgentProviderSetting struct {
	ID               uint64        `gorm:"column:id;primaryKey" json:"id"`
	Provider         AgentProvider `gorm:"column:provider" json:"provider"`
	Label            string        `gorm:"column:label" json:"label"`
	AllowCustomModel bool          `gorm:"column:allow_custom_model" json:"allow_custom_model"`
	Sort             int           `gorm:"column:sort" json:"sort"`
	IsDeleted        bool          `gorm:"column:is_deleted" json:"is_deleted"`
	DeletedAt        *time.Time    `gorm:"column:deleted_at" json:"deleted_at"`
	CreatedAt        time.Time     `gorm:"column:created_at" json:"created_at"`
	UpdatedAt        time.Time     `gorm:"column:updated_at" json:"updated_at"`
}

func (AgentProviderSetting) TableName() string {
	return "storyteller_agent_providers"
}

type AgentModel struct {
	ID          uint64     `gorm:"column:id;primaryKey" json:"id"`
	ProviderID  uint64     `gorm:"column:provider_id" json:"provider_id"`
	Name        string     `gorm:"column:name" json:"name"`
	Label       string     `gorm:"column:label" json:"label"`
	Description string     `gorm:"column:description" json:"description"`
	Price       string     `gorm:"column:price" json:"price"`
	Sort        int        `gorm:"column:sort" json:"sort"`
	IsDeleted   bool       `gorm:"column:is_deleted" json:"is_deleted"`
	DeletedAt   *time.Time `gorm:"column:deleted_at" json:"deleted_at"`
	CreatedAt   time.Time  `gorm:"column:created_at" json:"created_at"`
	UpdatedAt   time.Time  `gorm:"column:updated_at" json:"updated_at"`
}

func (AgentModel) TableName() string {
	return "storyteller_agent_models"
}

type AgentPromptVersion struct {
	ID            uint64     `gorm:"column:id;primaryKey" json:"id"`
	AgentID       uint64     `gorm:"column:agent_id" json:"agent_id"`
	Name          string     `gorm:"column:name" json:"name"`
	DefaultPrompt string     `gorm:"column:default_prompt" json:"default_prompt"`
	DeletedAt     *time.Time `gorm:"column:deleted_at" json:"deleted_at"`
	CreatedAt     time.Time  `gorm:"column:created_at" json:"created_at"`
	UpdatedAt     time.Time  `gorm:"column:updated_at" json:"updated_at"`
}

func (AgentPromptVersion) TableName() string {
	return "storyteller_agent_prompt_versions"
}

type Story struct {
	ID        uint64 `gorm:"column:id;primaryKey" json:"id"`
	PublicID  string `gorm:"column:public_id" json:"public_id"`
	ProjectID uint64 `gorm:"column:project_id" json:"project_id"`
	// ParentID：所屬冊（另一筆 is_volume=true 的 Story）的 id，NULL 代表未分冊或本身就是一冊。
	ParentID *uint64 `gorm:"column:parent_id" json:"parent_id"`
	// IsVolume：是否為冊——只有標題、不使用內容欄位的容器故事，不能巢狀（IsVolume=true 時 ParentID 必為 nil）。
	IsVolume bool `gorm:"column:is_volume" json:"is_volume"`
	// ContentType：text=一般文字故事，LatestContent 是 markdown；image=圖像作品（「話」），
	// LatestContent 是 JSON（見 StoryImageContent），不能用 wordCount 之類的文字邏輯處理。
	// 建立時決定，UpdateStory／UpdateVolume 都不可變更。專案層級已沒有 content_type（2026-09-21 移除）。
	ContentType     ProjectContentType `gorm:"column:content_type" json:"content_type"`
	Title           string             `gorm:"column:title" json:"title"`
	Summary         string             `gorm:"column:summary" json:"summary"`
	Status          StoryStatus        `gorm:"column:status" json:"status"`
	Sort            int                `gorm:"column:sort" json:"sort"`
	LatestContent   string             `gorm:"column:latest_content" json:"latest_content"`
	LatestVersionID *uint64            `gorm:"column:latest_version_id" json:"latest_version_id"`
	WordCount       uint               `gorm:"column:word_count" json:"word_count"`
	IsDeleted       bool               `gorm:"column:is_deleted" json:"is_deleted"`
	DeletedAt       *time.Time         `gorm:"column:deleted_at" json:"deleted_at"`
	// DeleteReason 是內部處置的理由 slug（見 moderation.go）；NULL＝使用者自己刪的
	DeleteReason *string   `gorm:"column:delete_reason" json:"-"`
	CreatedAt    time.Time `gorm:"column:created_at" json:"created_at"`
	UpdatedAt    time.Time `gorm:"column:updated_at" json:"updated_at"`
	// Authors 是這一話的公開署名，身份只用 pen_name；ProfileIDs 只有擁有者管理端會帶。
	Authors    []AuthorIdentityOutput `gorm:"-" json:"authors,omitempty"`
	ProfileIDs []uint64               `gorm:"-" json:"profile_ids,omitempty"`
}

func (Story) TableName() string { return "storyteller_stories" }

// StoryVolumeEvent 記錄故事的冊隸屬關係異動（新增到某冊、搬到另一冊、移出冊、
// 故事在某冊裡被刪除），FromVolumeID／ToVolumeID 皆可為 nil 代表「沒有冊」。
// 查詢一冊的異動時間軸用 `WHERE from_volume_id = :id OR to_volume_id = :id`，
// 同一筆紀錄會同時出現在來源冊跟目標冊的時間軸裡。
type StoryVolumeEvent struct {
	ID           uint64    `gorm:"column:id;primaryKey" json:"id"`
	StoryID      uint64    `gorm:"column:story_id" json:"story_id"`
	FromVolumeID *uint64   `gorm:"column:from_volume_id" json:"from_volume_id"`
	ToVolumeID   *uint64   `gorm:"column:to_volume_id" json:"to_volume_id"`
	CreatedAt    time.Time `gorm:"column:created_at" json:"created_at"`
}

func (StoryVolumeEvent) TableName() string { return "storyteller_story_volume_events" }

// StoryVolumeEventOutput 附上故事標題，供冊活動歷史畫面顯示使用，不用另外查一次故事列表比對。
type StoryVolumeEventOutput struct {
	ID            uint64    `gorm:"column:id" json:"id"`
	StoryID       uint64    `gorm:"column:story_id" json:"story_id"`
	StoryPublicID string    `gorm:"column:story_public_id" json:"story_public_id"`
	StoryTitle    string    `gorm:"column:story_title" json:"story_title"`
	FromVolumeID  *uint64   `gorm:"column:from_volume_id" json:"from_volume_id"`
	ToVolumeID    *uint64   `gorm:"column:to_volume_id" json:"to_volume_id"`
	CreatedAt     time.Time `gorm:"column:created_at" json:"created_at"`
}

// StoryVolumeActivity 是一冊的活動歷史：Events 是冊隸屬關係異動（新增/搬移/移出/刪除），
// Versions 是衍生查詢——底下故事（依目前 parent_id）存檔產生的版本記錄。
type StoryVolumeActivity struct {
	Events   []StoryVolumeEventOutput `json:"events"`
	Versions []StoryVersion           `json:"versions"`
}

type StoryVersion struct {
	ID      uint64 `gorm:"column:id;primaryKey" json:"id"`
	StoryID uint64 `gorm:"column:story_id" json:"story_id"`
	Title   string `gorm:"column:title" json:"title"`
	Summary string `gorm:"column:summary" json:"summary"`
	Content string `gorm:"column:content" json:"content"`
	Source  string `gorm:"column:source" json:"source"`
	// RevertedFromVersionID：這個版本是使用者「回復到某個舊版本」產生的，記錄回復的來源版本。
	RevertedFromVersionID *uint64 `gorm:"column:reverted_from_version_id" json:"reverted_from_version_id"`
	// ConflictedWithVersionID：存檔當下 base_version_id 已經不是最新版本，記錄當時真正
	// 最新的那個版本，讓編輯歷史事後也能看出這個版本是不是蓋在衝突上，不只依賴當次回應。
	ConflictedWithVersionID *uint64    `gorm:"column:conflicted_with_version_id" json:"conflicted_with_version_id"`
	WordCount               uint       `gorm:"column:word_count" json:"word_count"`
	DeletedAt               *time.Time `gorm:"column:deleted_at" json:"deleted_at"`
	CreatedAt               time.Time  `gorm:"column:created_at" json:"created_at"`
	UpdatedAt               time.Time  `gorm:"column:updated_at" json:"updated_at"`
}

func (StoryVersion) TableName() string { return "storyteller_story_versions" }

// StoryBookmark 同時承載文字書籤（逐行）與圖片書籤（逐頁）：LineID 對文字故事是行號的
// 字串形式（"0"、"12"...），對圖片故事是 StoryImagePage.ID。StoryVersionID 只有文字書籤
// 會填——文字內容逐版本可能不同，line_id 指到的行要綁定特定版本才能判斷是否過期；
// 圖片頁面 id 本身穩定、不隨版本變動，圖片書籤故意留 NULL，不受版本更新影響。
type StoryBookmark struct {
	ID             uint64    `gorm:"column:id;primaryKey" json:"id"`
	UserID         uint64    `gorm:"column:user_id" json:"user_id"`
	StoryID        uint64    `gorm:"column:story_id" json:"story_id"`
	StoryVersionID *uint64   `gorm:"column:story_version_id" json:"story_version_id,omitempty"`
	LineID         string    `gorm:"column:line_id" json:"line_id"`
	CreatedAt      time.Time `gorm:"column:created_at" json:"created_at"`
	UpdatedAt      time.Time `gorm:"column:updated_at" json:"updated_at"`
}

func (StoryBookmark) TableName() string { return "storyteller_story_bookmarks" }

// StoryBookmarkOutput 附上所屬章節的 public_id／標題／內容類型，供讀者頁側欄書籤列表
// 跨章節顯示與產生跳轉連結使用。LatestStoryVersionID／LinePreview 只對文字書籤有意義
// （文字書籤才綁 story_version_id，用來比對是否已經過期）；PageSort／ThumbnailURL 只對
// 圖片書籤有意義，兩者都需要解析 LatestContent 的 JSON 才能算出來，SQL 查不到，由
// service 層依 ContentType 分開填入。
type StoryBookmarkOutput struct {
	ID                   uint64             `gorm:"column:id" json:"id"`
	StoryID              uint64             `gorm:"column:story_id" json:"story_id"`
	StoryPublicID        string             `gorm:"column:story_public_id" json:"story_public_id"`
	StoryTitle           string             `gorm:"column:story_title" json:"story_title"`
	ContentType          ProjectContentType `gorm:"column:content_type" json:"content_type"`
	StoryVersionID       *uint64            `gorm:"column:story_version_id" json:"story_version_id,omitempty"`
	LatestStoryVersionID uint64             `gorm:"column:latest_story_version_id" json:"latest_story_version_id,omitempty"`
	LineID               string             `gorm:"column:line_id" json:"line_id"`
	LinePreview          string             `gorm:"-" json:"line_preview,omitempty"`
	// PageSort 不能加 omitempty——第一頁的排序值就是 0，omitempty 會把這個合法值
	// 誤判成「空值」整欄從 JSON 消失，前端讀到 undefined 後 (page_sort ?? -1) < 0
	// 就會把第一頁的書籤誤判成「頁面已被刪除」。
	PageSort     int       `gorm:"-" json:"page_sort"`
	ThumbnailURL string    `gorm:"-" json:"thumbnail_url,omitempty"`
	CreatedAt    time.Time `gorm:"column:created_at" json:"created_at"`
}

type Lore struct {
	ID                 uint64  `gorm:"column:id;primaryKey" json:"id"`
	PublicID           string  `gorm:"column:public_id" json:"public_id"`
	ProjectID          uint64  `gorm:"column:project_id" json:"project_id"`
	CollectionID       *uint64 `gorm:"column:collection_id" json:"-"`
	CollectionPublicID string  `gorm:"-" json:"collection_id,omitempty"`
	Title              string  `gorm:"column:title" json:"title"`
	// Status：draft＝只有作者看得到，completed＝對讀者公開；沿用故事的狀態值，預設不公開
	Status StoryStatus `gorm:"column:status" json:"status"`
	// Summary：給讀者看的設定摘要，顯示在設定列表與設定頁頂端
	Summary string `gorm:"column:summary" json:"summary"`
	// IsSpoiler：含劇透的設定，讀者要先讀完 DependsOn 裡的內容，否則得先確認才能看（軟性閘門）
	IsSpoiler bool `gorm:"column:is_spoiler" json:"is_spoiler"`
	// DependsOn 由 service 另外查 storyteller_lore_dependencies 補上；公開閱讀頁只放讀者讀得到的對象
	DependsOn       []LoreDependencyRef `gorm:"-" json:"depends_on,omitempty"`
	LatestContent   string              `gorm:"column:latest_content" json:"latest_content"`
	LatestVersionID *uint64             `gorm:"column:latest_version_id" json:"latest_version_id"`
	WordCount       uint                `gorm:"column:word_count" json:"word_count"`
	IsDeleted       bool                `gorm:"column:is_deleted" json:"is_deleted"`
	DeletedAt       *time.Time          `gorm:"column:deleted_at" json:"deleted_at"`
	// DeleteReason 是內部處置的理由 slug（見 moderation.go）；NULL＝使用者自己刪的
	DeleteReason *string   `gorm:"column:delete_reason" json:"-"`
	CreatedAt    time.Time `gorm:"column:created_at" json:"created_at"`
	UpdatedAt    time.Time `gorm:"column:updated_at" json:"updated_at"`
}

func (Lore) TableName() string { return "storyteller_lores" }

// LoreVersion 的 RevertedFromVersionID／ConflictedWithVersionID 語意跟 StoryVersion 一樣。
type LoreVersion struct {
	ID                      uint64     `gorm:"column:id;primaryKey" json:"id"`
	LoreID                  uint64     `gorm:"column:lore_id" json:"lore_id"`
	Title                   string     `gorm:"column:title" json:"title"`
	Content                 string     `gorm:"column:content" json:"content"`
	Source                  string     `gorm:"column:source" json:"source"`
	RevertedFromVersionID   *uint64    `gorm:"column:reverted_from_version_id" json:"reverted_from_version_id"`
	ConflictedWithVersionID *uint64    `gorm:"column:conflicted_with_version_id" json:"conflicted_with_version_id"`
	WordCount               uint       `gorm:"column:word_count" json:"word_count"`
	DeletedAt               *time.Time `gorm:"column:deleted_at" json:"deleted_at"`
	CreatedAt               time.Time  `gorm:"column:created_at" json:"created_at"`
	UpdatedAt               time.Time  `gorm:"column:updated_at" json:"updated_at"`
}

func (LoreVersion) TableName() string { return "storyteller_lore_versions" }

// StoryChatStatus 標示一輪 agentic 對話目前落地到哪個階段：in_progress 是已經
// 存了使用者問題、provider 正在處理；pending 是 provider 第一輪失敗、timeout 或
// process 中斷後可重送；completed 是已經拿到回覆（正常或撞到步數上限但仍有部分結果）。
type StoryChatStatus string

const (
	StoryChatStatusPending    StoryChatStatus = "pending"
	StoryChatStatusInProgress StoryChatStatus = "in_progress"
	StoryChatStatusCompleted  StoryChatStatus = "completed"
)

type StoryChat struct {
	ID        uint64          `gorm:"column:id;primaryKey" json:"id"`
	StoryID   *uint64         `gorm:"column:story_id" json:"story_id"`
	LoreID    *uint64         `gorm:"column:lore_id" json:"lore_id"`
	UserID    uint64          `gorm:"column:user_id" json:"user_id"`
	Status    StoryChatStatus `gorm:"column:status" json:"status"`
	CreatedAt time.Time       `gorm:"column:created_at" json:"created_at"`
	UpdatedAt time.Time       `gorm:"column:updated_at" json:"updated_at"`
}

func (StoryChat) TableName() string { return "storyteller_story_chats" }

// AgentChatTarget 是一筆 chat 掛在哪個專案／故事／設定集底下（由 chat id 反查，見 repository.AgentChatTarget）。
type AgentChatTarget struct {
	ProjectPublicID string `gorm:"column:project_public_id"`
	Kind            string `gorm:"column:kind"` // story 或 lore
	TargetPublicID  string `gorm:"column:target_public_id"`
}

type AgentProposalStatus string

const (
	AgentProposalStatusPending  AgentProposalStatus = "pending"
	AgentProposalStatusApplied  AgentProposalStatus = "applied"
	AgentProposalStatusRejected AgentProposalStatus = "rejected"
)

// AgentProposal 是 AI 助理提出、被 CaptureWriteToolsAsProposals 攔下來的寫入類工具
// 呼叫，取代原本只存在 chat message metadata JSON 快照裡的做法——這樣使用者
// 套用／否決之後，狀態才有地方持久化，不會重新整理頁面就打回「待確認」。
// ChatID 對應 storyteller_story_chats：每輪 agentic 對話都會建一筆新的 chat，
// 一個 chat 剛好對應一則 assistant 訊息，不需要另外存 message_id。
type AgentProposal struct {
	ID         uint64              `gorm:"column:id;primaryKey" json:"id"`
	PublicID   string              `gorm:"column:public_id" json:"public_id"`
	ChatID     uint64              `gorm:"column:chat_id" json:"chat_id"`
	ToolCallID string              `gorm:"column:tool_call_id" json:"tool_call_id"`
	ToolName   string              `gorm:"column:tool_name" json:"tool_name"`
	Arguments  string              `gorm:"column:arguments" json:"arguments"`
	Status     AgentProposalStatus `gorm:"column:status" json:"status"`
	AppliedAt  *time.Time          `gorm:"column:applied_at" json:"applied_at"`
	CreatedAt  time.Time           `gorm:"column:created_at" json:"created_at"`
	UpdatedAt  time.Time           `gorm:"column:updated_at" json:"updated_at"`
}

func (AgentProposal) TableName() string { return "storyteller_agent_proposals" }

type StoryChatMessage struct {
	ID       uint64          `gorm:"column:id;primaryKey" json:"id"`
	ChatID   uint64          `gorm:"column:chat_id" json:"chat_id"`
	Role     ChatMessageRole `gorm:"column:role" json:"role"`
	Content  string          `gorm:"column:content" json:"content"`
	Metadata string          `gorm:"column:metadata" json:"metadata"`
	// RawProviderResponse 是純除錯用欄位：這則 assistant 訊息生成過程中每一次
	// provider.Generate() 呼叫收到的原始 response body（JSON 陣列字串，一個
	// 字元都沒有精簡），跟 Metadata 已經解析過的 tool_calls/results 摘要分開存。
	// 故意不給 json tag 曝光到 API——可能之後會直接刪掉這個欄位，只供直接查 DB
	// 除錯用（見 agenticQueryAssistantMessage／buildAgentRunMessages 的說明）。
	RawProviderResponse *string    `gorm:"column:raw_provider_response" json:"-"`
	DeletedAt           *time.Time `gorm:"column:deleted_at" json:"deleted_at"`
	CreatedAt           time.Time  `gorm:"column:created_at" json:"created_at"`
	UpdatedAt           time.Time  `gorm:"column:updated_at" json:"updated_at"`
}

func (StoryChatMessage) TableName() string {
	return "storyteller_story_chat_messages"
}

type ProjectRanking struct {
	ID             uint64     `gorm:"column:id;primaryKey" json:"id"`
	UserID         uint64     `gorm:"column:user_id" json:"user_id"`
	ProjectID      uint64     `gorm:"column:project_id" json:"project_id"`
	Ranking        *float64   `gorm:"column:ranking" json:"ranking"`
	IsFavorite     bool       `gorm:"column:is_favorite" json:"is_favorite"`
	FavoriteHidden bool       `gorm:"column:favorite_hidden" json:"favorite_hidden"`
	DeletedAt      *time.Time `gorm:"column:deleted_at" json:"deleted_at"`
	CreatedAt      time.Time  `gorm:"column:created_at" json:"created_at"`
	UpdatedAt      time.Time  `gorm:"column:updated_at" json:"updated_at"`
	Project        Project    `gorm:"foreignKey:ProjectID" json:"project"`
}

func (ProjectRanking) TableName() string {
	return "storyteller_project_rankings"
}

type AuthorFavorite struct {
	ID     uint64 `gorm:"column:id;primaryKey" json:"id"`
	UserID uint64 `gorm:"column:user_id" json:"user_id"`
	// FollowerProfileID 是追蹤者用哪個身份追蹤（0＝帳號本人）；以筆名追蹤的不會出現在本人的公開輸出
	FollowerProfileID uint64     `gorm:"column:follower_profile_id" json:"-"`
	AuthorUserID      uint64     `gorm:"column:author_user_id" json:"author_user_id"`
	AuthorProfileID   uint64     `gorm:"column:author_profile_id" json:"author_profile_id"`
	Hidden            bool       `gorm:"column:hidden" json:"hidden"`
	DeletedAt         *time.Time `gorm:"column:deleted_at" json:"deleted_at"`
	CreatedAt         time.Time  `gorm:"column:created_at" json:"created_at"`
	UpdatedAt         time.Time  `gorm:"column:updated_at" json:"updated_at"`
}

func (AuthorFavorite) TableName() string {
	return "storyteller_author_favorites"
}

type UserProfile struct {
	ID uint64 `gorm:"column:id;primaryKey" json:"id"`
	// PublicID 對外（例如管理後台）指向這個帳號時用；內部流水號不對外
	PublicID         string   `gorm:"column:public_id" json:"-"`
	UserID           uint64   `gorm:"column:user_id" json:"user_id"`
	FirebaseUID      string   `gorm:"column:firebase_uid" json:"firebase_uid"`
	Email            *string  `gorm:"column:email" json:"email"`
	DisplayName      *string  `gorm:"column:display_name" json:"display_name"`
	PhotoURL         *string  `gorm:"column:photo_url" json:"photo_url"`
	PenName          string   `gorm:"column:pen_name" json:"pen_name"`
	Bio              string   `gorm:"column:bio" json:"bio"`
	UseDefaultAvatar bool     `gorm:"column:use_default_avatar" json:"use_default_avatar"`
	AvatarURL        string   `gorm:"column:avatar_url" json:"avatar_url"`
	SNSLinks         SNSLinks `gorm:"column:sns_links;type:json" json:"sns_links"`
	// SNSPrivateKeys 是 SNSLinks 裡設成「僅自己」的 key，公開輸出時濾掉（見 PublicSNSLinks）
	SNSPrivateKeys          StringList `gorm:"column:sns_private_keys;type:json" json:"sns_private_keys"`
	HideFavoriteProjects    bool       `gorm:"column:hide_favorite_projects" json:"hide_favorite_projects"`
	HideFavoriteAuthors     bool       `gorm:"column:hide_favorite_authors" json:"hide_favorite_authors"`
	AutoSaveEnabled         bool       `gorm:"column:auto_save_enabled" json:"auto_save_enabled"`
	AutoSaveIntervalMinutes int        `gorm:"column:auto_save_interval_minutes" json:"auto_save_interval_minutes"`
	DeletedAt               *time.Time `gorm:"column:deleted_at" json:"deleted_at"`
	IsDeleted               bool       `gorm:"column:is_deleted" json:"-"`
	// DeleteReason 是內部處置的理由 slug（見 moderation.go）；NULL＝使用者自己刪的
	DeleteReason *string   `gorm:"column:delete_reason" json:"-"`
	CreatedAt    time.Time `gorm:"column:created_at" json:"created_at"`
	UpdatedAt    time.Time `gorm:"column:updated_at" json:"updated_at"`
}

func (UserProfile) TableName() string {
	return "storyteller_users"
}

// PersonalAccessToken 供外部工具（如 MCP client）以 Bearer token 存取 storyteller API，
// 只存 SHA-256 雜湊，明碼只在建立當下回傳一次。
type PersonalAccessToken struct {
	ID          uint64     `gorm:"column:id;primaryKey" json:"id"`
	PublicID    string     `gorm:"column:public_id" json:"public_id"`
	UserID      uint64     `gorm:"column:user_id" json:"user_id"`
	Label       string     `gorm:"column:label" json:"label"`
	TokenHash   string     `gorm:"column:token_hash" json:"-"`
	TokenPrefix string     `gorm:"column:token_prefix" json:"token_prefix"`
	LastUsedAt  *time.Time `gorm:"column:last_used_at" json:"last_used_at"`
	ExpiresAt   *time.Time `gorm:"column:expires_at" json:"expires_at"`
	IsDeleted   bool       `gorm:"column:is_deleted" json:"-"`
	DeletedAt   *time.Time `gorm:"column:deleted_at" json:"-"`
	CreatedAt   time.Time  `gorm:"column:created_at" json:"created_at"`
	UpdatedAt   time.Time  `gorm:"column:updated_at" json:"updated_at"`
}

func (PersonalAccessToken) TableName() string { return "storyteller_personal_access_tokens" }

type PersonalAccessTokenRequest struct {
	Label         string `json:"label"`
	ExpiresInDays *int   `json:"expires_in_days"`
}

type PersonalAccessTokenOutput struct {
	ID          uint64     `json:"id"`
	PublicID    string     `json:"public_id"`
	Label       string     `json:"label"`
	TokenPrefix string     `json:"token_prefix"`
	LastUsedAt  *time.Time `json:"last_used_at"`
	ExpiresAt   *time.Time `json:"expires_at"`
	CreatedAt   time.Time  `json:"created_at"`
}

// PersonalAccessTokenCreateOutput 多帶一個明碼 Token，只在建立當下回傳一次，之後查不到。
type PersonalAccessTokenCreateOutput struct {
	PersonalAccessTokenOutput
	Token string `json:"token"`
}

type ProjectRequest struct {
	Name        string            `json:"name"`
	Slug        string            `json:"slug"`
	Description string            `json:"description"`
	Visibility  ProjectVisibility `json:"visibility"`
	Rating      ProjectRating     `json:"rating"`
	Tags        []string          `json:"tags"`
	// CoverAssetPublicID 用指標區分「省略＝不變更」與「空字串＝清除封面」。
	CoverAssetPublicID *string `json:"cover_asset_public_id,omitempty"`
	// CoverLayout／CoverFocalPoint 都是「省略＝不變更目前設定」，理由跟 CoverAssetPublicID
	// 一樣：PUT 是整包覆蓋，像首頁切公開狀態這類只想改別的欄位的呼叫端不會帶這兩個欄位，
	// 不能因為沒帶就被清空。
	CoverLayout     *ProjectCoverLayout     `json:"cover_layout,omitempty"`
	CoverFocalPoint *ProjectCoverFocalPoint `json:"cover_focal_point,omitempty"`
}

type AgentRequest struct {
	Name          string `json:"name"`
	DefaultPrompt string `json:"default_prompt"`
}

// AgentRunReference 是使用者在需求裡用 @ 引用、由前端解析好的一筆故事／設定集。
type AgentRunReference struct {
	Kind    string `json:"kind"` // story 或 lore
	Title   string `json:"title"`
	Token   string `json:"token"` // 例如 @thisStory、@story:[標題]
	Content string `json:"content"`
}

type AgentRunRequest struct {
	Mode        AgentRunMode `json:"mode"`
	Instruction string       `json:"instruction"`
	// FullContent 是編輯器目前未儲存的全文（沒有選取文字時才會送進 request）。
	FullContent     string `json:"full_content"`
	SelectedContent string `json:"selected_content"`
	// References／ReplyContent 是結構化欄位，取代過去前端把 @ 參照與回覆對象用文字 fence
	// 塞進 full_content 的做法（有選取文字時那些內容還會整段被丟掉）。
	References   []AgentRunReference `json:"references,omitempty"`
	ReplyContent string              `json:"reply_content,omitempty"`
	// PersonaAgentID 是使用者用 /<名稱> 明確指定的自建 skill（storyteller_agents.id）；空代表不套人設。
	PersonaAgentID *uint64 `json:"persona_agent_id,omitempty"`
	// ProviderAPIKeyID 留空時沿用 Agent 綁定的預設 key；帶值時這次呼叫改用這把 key
	// 執行（可以跟 Agent 記錄的 provider 不同——見 resolveAgentProviderAPIKey）。
	ProviderAPIKeyID *uint64 `json:"provider_apikey_id,omitempty"`
	// ModelName 留空時沿用 Agent 記錄的預設 model；帶值時這次呼叫改用這個 model
	// 名稱——跟 ProviderAPIKeyID 是各自獨立的覆寫，可以只換 key、只換 model，
	// 或兩個一起換。
	ModelName string `json:"model_name,omitempty"`
}

type ProviderAPIKeyRequest struct {
	Provider AgentProvider `json:"provider"`
	Label    string        `json:"label"`
	Endpoint string        `json:"endpoint"`
	APIKey   string        `json:"api_key"`
}

type ProviderAPIKeyUpdateRequest struct {
	Label    string `json:"label"`
	Endpoint string `json:"endpoint"`
	APIKey   string `json:"api_key"`
}

type ProviderAPIKeyOutput struct {
	ID           uint64        `json:"id"`
	Provider     AgentProvider `json:"provider"`
	Label        string        `json:"label"`
	Endpoint     string        `json:"endpoint"`
	LastTestedAt *time.Time    `json:"last_tested_at"`
	LastTestOK   *bool         `json:"last_test_ok"`
	CreatedAt    time.Time     `json:"created_at"`
	UpdatedAt    time.Time     `json:"updated_at"`
}

type ProviderAPIKeyTestRequest struct {
	ModelName string `json:"model_name"`
}

type ProviderAPIKeyModelRequest struct {
	Name string `json:"name"`
}

type ProviderAPIKeyModelOutput struct {
	ID               uint64    `json:"id"`
	ProviderAPIKeyID uint64    `json:"provider_apikey_id"`
	Name             string    `json:"name"`
	Sort             int       `json:"sort"`
	CreatedAt        time.Time `json:"created_at"`
	UpdatedAt        time.Time `json:"updated_at"`
}

type StoryRequest struct {
	Title   string      `json:"title"`
	Summary string      `json:"summary"`
	Status  StoryStatus `json:"status"`
	Sort    int         `json:"sort"`
	Content string      `json:"content"`
	// SaveTrigger 只有網頁編輯頁會帶，用來讓後端記錄這次存檔是自動存檔還是手動存檔；
	// 值只會是 "auto" 或 "manual"，其他呼叫端（如 MCP）留空即可。
	SaveTrigger string `json:"save_trigger,omitempty"`
	// BaseVersionID 是呼叫端目前手上內容對應的版本 id；預設只回報 version_conflict，
	// AbortOnConflict=true 時才會在版本落後時拒絕整個 transaction。留空就不檢查。
	BaseVersionID *uint64 `json:"base_version_id,omitempty"`
	// AbortOnConflict 只供需要 fail-before-write 的呼叫端使用；一般網頁存檔維持既有
	// last-write-wins＋version_conflict 回報，AI 核准寫回則必須設為 true。
	AbortOnConflict bool `json:"abort_on_conflict,omitempty"`
	// ParentID 是所屬冊的 public_id；空字串或 nil 代表移出冊／不分冊。
	// 只能指向 is_volume=true 的故事，後端會驗證。
	ParentID *string `json:"parent_id,omitempty"`
	// ContentType 只有建立時會用到（text=一般文字故事，image=圖像作品），更新時忽略此欄位。
	ContentType ProjectContentType `json:"content_type,omitempty"`
	// ProfileIDs 是擁有者管理端的署名（0=本人）。nil=建立時預設本人／更新時不動；空陣列視為 [0]。
	ProfileIDs *[]uint64 `json:"profile_ids,omitempty"`
}

// StoryMoveRequest 是「只搬移冊歸屬、不動內容」的專用請求，跟 LoreMoveRequest 對稱。
// 刻意跟 StoryRequest 分開，讓呼叫端不用先讀出目前的 title/content 才能搬移故事。
type StoryMoveRequest struct {
	// VolumePublicID 是目標冊的 public_id；空字串代表移出冊／不分冊。
	VolumePublicID string `json:"volume_public_id"`
}

// StoryPatchRequest 是只改排序／狀態／冊隸屬的局部更新（PATCH /projects/:project/stories/:story），
// 故事與冊共用；省略（nil）的欄位維持不變。這些都不算內容變更：不送內文、不寫 StoryVersion，
// 只記 audit——不會像整篇 PUT 那樣拿呼叫端手上的舊內文蓋掉別人（例如 MCP）剛寫的內容。
type StoryPatchRequest struct {
	Sort   *int         `json:"sort,omitempty"`
	Status *StoryStatus `json:"status,omitempty"`
	// ParentID 是目標冊的 public_id；空字串代表移出冊。冊本身不能帶（不支援冊中冊）。
	ParentID *string `json:"parent_id,omitempty"`
	// ProfileIDs 是署名（0＝本人）；空陣列視為只有本人。冊沒有署名，不能帶。
	ProfileIDs *[]uint64 `json:"profile_ids,omitempty"`
}

// LorePatchRequest 是設定的屬性異動（跟 StoryPatchRequest 對稱）：只改狀態／設定集，不寫版本、不進編輯歷史。
// CollectionID 是設定集 public_id，空字串代表移出設定集（未歸類）。
type LorePatchRequest struct {
	Status       *StoryStatus `json:"status,omitempty"`
	CollectionID *string      `json:"collection_id,omitempty"`
}

// StoryVolumeRequest 是冊的建立／重新命名請求，刻意跟 StoryRequest 分開、
// 只有標題欄位——冊沒有內容／摘要／狀態可以編輯。
type StoryVolumeRequest struct {
	Title string `json:"title"`
	// Sort 用來排彼此之間的順序，跟 StoryRequest.Sort 一樣是每次存檔都要帶目前值，
	// 不是只有拖曳排序時才送——重新命名時如果沒帶，會把 sort 洗成 0。
	Sort int `json:"sort"`
	// Status 是冊本身的公開／未公開狀態。冊關閉（draft）時，底下所有故事一律不對外顯示，
	// 不管故事自己的 status 是什麼——見 Repository.PublishedStories 的 join 邏輯。
	Status StoryStatus `json:"status"`
	// Summary 是這一冊／話給讀者看的說明文字。
	Summary string `json:"summary"`
}

// StoryImagePage 是「話」（Story.ContentType=image）JSON 內容裡的單一頁面。
type StoryImagePage struct {
	ID            string `json:"id"`
	Key           string `json:"key"`
	AssetPublicID string `json:"asset_public_id,omitempty"`
	Description   string `json:"description"`
	Sort          int    `json:"sort"`
}

// StoryImageContent 是 Story.LatestContent／StoryVersion.Content 在 ContentType=image
// 時實際存放的 JSON 結構，取代原本獨立的 storyteller_image_pages 表——一「話」的所有頁面
// 就是一筆 Story 存檔，版本歷史／回復完全沿用既有的 Story 機制，不需要另外處理。
type StoryImageContent struct {
	Pages []StoryImagePage `json:"pages"`
}

// StoryImagePageOutput 是讀取時輸出用的形狀，ImageURL 是簽過名的 CloudFront 網址
// （讀取當下才簽，不落地存）。Key 只有作者本人的管理頁（Service.ImageStoryPages）
// 會填值，用來讓編輯頁重組完整 JSON 存回去；公開／分享閱讀頁（PublicImageStoryPages／
// SharedImageStoryPages）不會填這個欄位，讀者不需要也不該拿到原始 S3 key。
type StoryImagePageOutput struct {
	ID            string `json:"id"`
	Key           string `json:"key,omitempty"`
	AssetPublicID string `json:"asset_public_id,omitempty"`
	ImageURL      string `json:"image_url"`
	Description   string `json:"description"`
	Sort          int    `json:"sort"`
}

// ImagePageUploadRequest 是 presign 請求，逐檔案帶 content type：一來讓伺服器能驗證
// 是不是允許的圖片類型，二來把它綁進 S3 PutObjectInput.ContentType，讓上傳當下送出的
// Content-Type header 必須跟這裡宣告的一致，signature 才會過。
type ImagePageUploadRequest struct {
	ContentTypes []string `json:"content_types"`
}

// ImagePageUploadOutput 是單張圖的 presigned PUT 網址跟對應的 S3 object key，
// 呼叫端上傳成功後把 Key 原樣帶回 ImagePageRequest.Key 供後續建立頁面時關聯。
type ImagePageUploadOutput struct {
	Key       string `json:"key"`
	UploadURL string `json:"upload_url"`
	// Tagging 是這個 presigned PUT 簽章時綁定的 x-amz-tagging 值——presign 時把
	// Tagging 放進 PutObjectInput 會讓它變成 SignedHeaders 的一部分，S3 端驗證
	// 簽章時要求上傳請求也帶一模一樣的 x-amz-tagging header，不然會被判定成
	// SignatureDoesNotMatch（403）。前端 PUT 檔案時必須把這個值原封不動當
	// x-amz-tagging header 送出，這裡回傳出去就是讓前端不用自己另外硬編一份
	// 常數字串去猜要傳什麼。
	Tagging string `json:"tagging"`
}

type AssetUploadFileRequest struct {
	ContentType      string `json:"content_type"`
	OriginalFilename string `json:"original_filename"`
}

type AssetUploadRequest struct {
	Files []AssetUploadFileRequest `json:"files"`
}

type AssetUploadOutput struct {
	Key              string `json:"key"`
	UploadURL        string `json:"upload_url"`
	ContentType      string `json:"content_type"`
	OriginalFilename string `json:"original_filename"`
	// Tagging：見 ImagePageUploadOutput.Tagging 的說明，前端 PUT 檔案時必須
	// 原封不動帶成 x-amz-tagging header，否則簽章驗證會失敗（403）。
	Tagging string `json:"tagging"`
}

type AssetReplacePresignRequest struct {
	MimeType string `json:"mime_type"`
	Filename string `json:"filename"`
	Size     uint64 `json:"size"`
}

type AssetReplacePresignOutput struct {
	PendingKey string `json:"pending_key"`
	UploadURL  string `json:"upload_url"`
	MimeType   string `json:"mime_type"`
	Filename   string `json:"filename"`
	// Tagging：見 ImagePageUploadOutput.Tagging 的說明，前端 PUT 檔案時必須
	// 原封不動帶成 x-amz-tagging header，否則簽章驗證會失敗（403）。
	Tagging string `json:"tagging"`
}

type AssetReplaceConfirmRequest struct {
	PendingKey string `json:"pending_key"`
}

type AssetConfirmRequest struct {
	Key              string        `json:"key"`
	ContentType      string        `json:"content_type"`
	CollectionID     string        `json:"collection_id"`
	OriginalFilename string        `json:"original_filename"`
	Title            string        `json:"title"`
	AltText          string        `json:"alt_text"`
	Description      string        `json:"description"`
	Metadata         AssetMetadata `json:"metadata"`
}

type AssetUpdateRequest struct {
	Title       string        `json:"title"`
	AltText     string        `json:"alt_text"`
	Description string        `json:"description"`
	Metadata    AssetMetadata `json:"metadata"`
}

type AssetMoveRequest struct {
	CollectionID string `json:"collection_id"`
}

type AssetCollectionRequest struct {
	Name        string `json:"name"`
	Description string `json:"description"`
	Sort        int    `json:"sort"`
}

type AssetOutput struct {
	ID               uint64        `json:"id"`
	PublicID         string        `json:"public_id"`
	ProjectID        uint64        `json:"project_id"`
	CollectionID     string        `json:"collection_id,omitempty"`
	AssetType        AssetType     `json:"asset_type"`
	MimeType         string        `json:"mime_type"`
	FileExt          string        `json:"file_ext"`
	FileSize         uint64        `json:"file_size"`
	Metadata         AssetMetadata `json:"metadata"`
	OriginalFilename string        `json:"original_filename"`
	Title            string        `json:"title"`
	AltText          string        `json:"alt_text"`
	Description      string        `json:"description"`
	PreviewURL       string        `json:"preview_url"`
	ReferenceCount   int64         `json:"reference_count"`
	CreatedAt        time.Time     `json:"created_at"`
	UpdatedAt        time.Time     `json:"updated_at"`
}

type AssetPageOutput struct {
	Assets     []AssetOutput `json:"assets"`
	TotalCount int64         `json:"total_count"`
	Page       int           `json:"page"`
	PageSize   int           `json:"page_size"`
}

type AssetCollectionOutput struct {
	ID          uint64    `json:"id"`
	PublicID    string    `json:"public_id"`
	ProjectID   uint64    `json:"project_id"`
	Name        string    `json:"name"`
	Description string    `json:"description"`
	Sort        int       `json:"sort"`
	AssetCount  int64     `json:"asset_count"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

type LoreRequest struct {
	Title   string `json:"title"`
	Content string `json:"content"`
	// Status／Summary 用指標區分「省略＝不變更」：編輯頁自動存檔與舊版 MCP client 都不會帶，
	// 不能因為沒帶就把已公開的設定改回草稿或清空摘要。建立時省略則是草稿、無摘要。
	Status  *StoryStatus `json:"status,omitempty"`
	Summary *string      `json:"summary,omitempty"`
	// IsSpoiler／DependsOn 同樣是「省略＝不變更」；DependsOn 傳空陣列代表清空依賴
	IsSpoiler       *bool                `json:"is_spoiler,omitempty"`
	DependsOn       *[]LoreDependencyRef `json:"depends_on,omitempty"`
	SaveTrigger     string               `json:"save_trigger,omitempty"`
	BaseVersionID   *uint64              `json:"base_version_id,omitempty"`
	AbortOnConflict bool                 `json:"abort_on_conflict,omitempty"`
	CollectionID    *string              `json:"collection_id,omitempty"`
}

type LoreMoveRequest struct {
	CollectionID string `json:"collection_id"`
}

type LoreCollectionRequest struct {
	Name        string `json:"name"`
	Description string `json:"description"`
	Sort        int    `json:"sort"`
}

type LoreCollectionOutput struct {
	ID          uint64    `json:"id"`
	PublicID    string    `json:"public_id"`
	ProjectID   uint64    `json:"project_id"`
	Name        string    `json:"name"`
	Description string    `json:"description"`
	Sort        int       `json:"sort"`
	LoreCount   int64     `json:"lore_count"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

type ProjectRankingRequest struct {
	Ranking float64 `json:"ranking"`
}

type FavoriteVisibilityRequest struct {
	Hidden bool `json:"hidden"`
}

type UserProfileRequest struct {
	PenName          string   `json:"pen_name"`
	Bio              string   `json:"bio"`
	UseDefaultAvatar bool     `json:"use_default_avatar"`
	AvatarURL        string   `json:"avatar_url"`
	SNSLinks         SNSLinks `json:"sns_links"`
	// SNSPrivateKeys 省略＝不變更（理由同 AuthorProfileRequest.SNSPrivateKeys）
	SNSPrivateKeys          *StringList `json:"sns_private_keys,omitempty"`
	HideFavoriteProjects    bool        `json:"hide_favorite_projects"`
	HideFavoriteAuthors     bool        `json:"hide_favorite_authors"`
	AutoSaveEnabled         bool        `json:"auto_save_enabled"`
	AutoSaveIntervalMinutes int         `json:"auto_save_interval_minutes"`
}

type ProjectRankingOutput struct {
	Ranking *float64 `json:"ranking"`
}

type AgentRunUsage struct {
	InputTokens  int `json:"input_tokens,omitempty"`
	OutputTokens int `json:"output_tokens,omitempty"`
	TotalTokens  int `json:"total_tokens,omitempty"`
}

// AgentRunResult 是一次 skill 執行完成後，用來組 assistant 訊息與 usage log 的內部結果。
// skill 與一般對話走同一條非同步 pipeline，送出的 HTTP 回應是 AgenticQueryResponse（處理中確認），
// 結果靠輪詢 GET .../agent-chats/:chat 取得，所以這個型別不對外輸出。
type AgentRunResult struct {
	Provider     AgentProvider
	ModelName    string
	Result       string
	Expression   string
	Usage        *AgentRunUsage
	FinishReason string
}

type AgenticReplyReferenceRequest struct {
	Kind             string `json:"kind"`
	MessageID        uint64 `json:"message_id,omitempty"`
	ProposalPublicID string `json:"proposal_public_id,omitempty"`
	Summary          string `json:"summary,omitempty"`
}

// AgentSubmitRequest 是 AI 助理唯一的送出請求體：一般對話與內建 skill（/rewrite 等）共用。
// 對應唯一的路由 POST /storyteller/agent-chats，目標（專案／故事／設定集）由請求體指定。
//
// 沒有「目前選中的 Agent」這個概念——輸入框上的 chip 只是在輸入框插入 /<名稱> 指令的捷徑，
// 請求明確帶了什麼，後端就用什麼：
//   - Skill：內建 skill（/rewrite 等），空＝一般對話；
//   - PersonaAgentID：使用者自建的 skill（storyteller_agents 的一筆，人設放在 DefaultPrompt），
//     空＝沒有人設；兩者可各自出現（<Skill>／<Persona>）；
//   - ProviderAPIKeyID／ModelName：這次用哪把 key、哪個 model，送出時必填（純 session 選擇，
//     不再有 Agent 記錄上的預設值）。
//
// 重送（resend）用同一個請求體，但只讀 ProviderAPIKeyID／ModelName，其餘一律重放當初存的
// request_xml。
type AgentSubmitRequest struct {
	// 這次對話掛在哪裡：ProjectPublicID 必填，StoryPublicID／LorePublicID 二選一。之後要支援專案層
	// 甚至全站層的 AI 助理，只需放寬這裡的組合（不帶 story／lore＝專案層…），不用再開新路由。
	ProjectPublicID string `json:"project_public_id"`
	StoryPublicID   string `json:"story_public_id,omitempty"`
	LorePublicID    string `json:"lore_public_id,omitempty"`

	Skill          AgentRunMode `json:"skill,omitempty"`
	PersonaAgentID *uint64      `json:"persona_agent_id,omitempty"`
	// Task 是使用者這次輸入的需求（前端通常已在開頭帶一行「> 回覆 XXX：摘要」的引言）。
	Task string `json:"task"`
	// FullContent／SelectedContent／References 只給 skill 用：編輯器未儲存的全文、選取的文字、
	// 需求裡用 @ 引用而由前端解析好的故事／設定集。
	FullContent     string              `json:"full_content,omitempty"`
	SelectedContent string              `json:"selected_content,omitempty"`
	References      []AgentRunReference `json:"references,omitempty"`
	// ReplyContent 是使用者按「回覆」時被回覆那則訊息（或被否決提案）的完整內容，留空代表不是
	// 在回覆任何訊息。ReplyReference 是送出後持久化用的短參照，Metadata 只保存它，避免每次回覆
	// 都把完整內容再複製一份。
	ReplyContent     string                        `json:"reply_content,omitempty"`
	ReplyReference   *AgenticReplyReferenceRequest `json:"reply_reference,omitempty"`
	ProviderAPIKeyID *uint64                       `json:"provider_apikey_id,omitempty"`
	ModelName        string                        `json:"model_name,omitempty"`
}

// AgenticToolCallOutput 是 agent 這一輪要求呼叫的其中一個工具（可能是唯讀查詢，
// 也可能是被攔截成提案的寫入類工具）。
type AgenticToolCallOutput struct {
	ID        string                 `json:"id"`
	Name      string                 `json:"name"`
	Arguments map[string]interface{} `json:"arguments"`
}

// AgenticToolResultOutput 是單一次工具呼叫的結果；Error 非空代表這次呼叫失敗，
// Content 是給前端顯示的錯誤說明（同一份文字也餵回去給模型看過）。
type AgenticToolResultOutput struct {
	Content string `json:"content"`
	Error   string `json:"error,omitempty"`
}

// AgenticStepOutput 是 agent loop 裡的一輪：這輪要求呼叫哪些工具、各自的結果
// （ToolCalls／Results 用同一個索引對應）。
type AgenticStepOutput struct {
	ToolCalls []AgenticToolCallOutput   `json:"tool_calls"`
	Results   []AgenticToolResultOutput `json:"results"`
}

// AgenticProposalOutput 是 agent 這輪對話裡想呼叫、但被攔下來、還沒真的執行的
// 寫入類工具呼叫，現在是持久化的 AgentProposal 資料列（見該型別的說明），不再是
// 純快照——PublicID／Status 讓前端可以呼叫 POST .../agentic-proposals/:proposal/
// apply 或 /reject，並且在重新整理頁面後看到正確的最新狀態，不會又打回「待確認」。
type AgenticProposalOutput struct {
	PublicID   string                 `json:"public_id"`
	ToolCallID string                 `json:"tool_call_id"`
	ToolName   string                 `json:"tool_name"`
	Arguments  map[string]interface{} `json:"arguments"`
	Status     AgentProposalStatus    `json:"status"`
}

// AgenticQueryResponse 是 AAS 聊天視窗一輪對話的回應。
type AgenticQueryResponse struct {
	// ChatID 是這輪對話存進 storyteller_story_chats 的那筆，不管有沒有拿到回覆
	// 都會帶（見 AgenticQueryOutput.ChatID 的說明）——前端用來讓即時樂觀更新的
	// 泡泡也能顯示「重送」，並在背景重新整理歷史時用這個值去重，避免同一輪
	// 對話重複顯示。
	ChatID uint64 `json:"chat_id,omitempty"`
	// UserMessageID／AssistantMessageID 讓前端剛送出還沒 refetch 的本地訊息也能
	// 盡快換成 DB message id；下一輪如果直接按「回覆」，metadata 才能只存參照。
	UserMessageID      uint64 `json:"user_message_id,omitempty"`
	AssistantMessageID uint64 `json:"assistant_message_id,omitempty"`
	// ChatStatus 是 ChatID 這筆 chat 在 DB 裡的真實狀態——不能靠 Warning 有沒有值
	// 猜，見 AgenticQueryOutput.ChatStatus 的說明。
	ChatStatus StoryChatStatus         `json:"chat_status,omitempty"`
	Provider   AgentProvider           `json:"provider"`
	ModelName  string                  `json:"model_name"`
	Result     string                  `json:"result"`
	Expression string                  `json:"expression,omitempty"`
	Steps      []AgenticStepOutput     `json:"steps"`
	Proposals  []AgenticProposalOutput `json:"proposals"`
	Usage      *AgentRunUsage          `json:"usage,omitempty"`
	// Warning 非空代表這輪對話撞到步數上限被強制中止（沒有真的拿到最終答案），
	// 但 Result／Steps／Proposals／Usage 仍然是累積到中止那刻的真實資料，不是
	// 空殼——前端要把這個情況當成「部分結果＋警告」呈現，不是整個當失敗處理。
	Warning string `json:"warning,omitempty"`
}

type AgenticReferenceContentResponse struct {
	Content string `json:"content"`
}

// AgentProposalPreviewRequest 是提案預覽的計算起點：前端帶編輯區目前的標題/摘要/內容
// （可能含未存檔變更），讓 diff 跟「先存檔再套用」後的實際結果一致；沒帶的欄位改用
// DB 最新版本。
type AgentProposalPreviewRequest struct {
	Title   *string `json:"title"`
	Summary *string `json:"summary"`
	Content *string `json:"content"`
}

// AgentProposalPreviewResponse 是提案「套用之後」的完整標題/摘要/內容，只計算不寫入。
type AgentProposalPreviewResponse struct {
	Title   string `json:"title"`
	Summary string `json:"summary"`
	Content string `json:"content"`
}

type AgenticChatResponse struct {
	ChatID     uint64                   `json:"chat_id"`
	ChatStatus StoryChatStatus          `json:"chat_status"`
	Messages   []StoryChatMessageOutput `json:"messages"`
}

type StoryChatMessageOutput struct {
	ID     uint64 `json:"id"`
	ChatID uint64 `json:"chat_id"`
	// ChatStatus 是這則訊息所屬 chat 目前的狀態（見 StoryChatStatus）——前端用來
	// 判斷一則 user 訊息是在處理中（in_progress）還是已經可重送（pending），不用
	// 自己比對同一個 chat_id 底下有沒有 assistant 訊息（分頁時兩則訊息可能被拆到
	// 不同頁，比對不可靠）。
	ChatStatus StoryChatStatus         `gorm:"column:chat_status" json:"chat_status"`
	Role       ChatMessageRole         `json:"role"`
	Content    string                  `json:"content"`
	Metadata   string                  `json:"metadata,omitempty"`
	Proposals  []AgenticProposalOutput `gorm:"-" json:"proposals,omitempty"`
	CreatedAt  time.Time               `json:"created_at"`
	UpdatedAt  time.Time               `json:"updated_at"`
}

// AgentUsageSummaryRow 是指定月份下，某把 Key 底下某個 project/story/lore 的
// token 用量加總，前端依 provider_apikey_id 再依 project_id、story_id/lore_id
// 分組組出「Key -> Project -> Story/Lore」三層報表。Agent 已跟 provider/key/model
// 剝離，不再是有意義的分組依據（見 Phase1至7工作項規劃.md Phase 8.7），改成
// project/story/lore；StoryID／LoreID 互斥，兩者皆空代表這筆用量記錄關聯不到
// 任何故事或設定集（例如對應的 chat 已被刪除）。
type AgentUsageSummaryRow struct {
	ProviderAPIKeyID    uint64        `gorm:"column:provider_apikey_id" json:"provider_apikey_id"`
	Provider            AgentProvider `gorm:"column:provider" json:"provider"`
	ProviderAPIKeyLabel string        `gorm:"column:provider_apikey_label" json:"provider_apikey_label"`
	ProjectID           *uint64       `gorm:"column:project_id" json:"project_id"`
	ProjectPublicID     string        `gorm:"column:project_public_id" json:"project_public_id,omitempty"`
	ProjectName         string        `gorm:"column:project_name" json:"project_name,omitempty"`
	StoryID             *uint64       `gorm:"column:story_id" json:"story_id"`
	StoryPublicID       string        `gorm:"column:story_public_id" json:"story_public_id,omitempty"`
	StoryTitle          string        `gorm:"column:story_title" json:"story_title,omitempty"`
	LoreID              *uint64       `gorm:"column:lore_id" json:"lore_id"`
	LorePublicID        string        `gorm:"column:lore_public_id" json:"lore_public_id,omitempty"`
	LoreTitle           string        `gorm:"column:lore_title" json:"lore_title,omitempty"`
	InputTokens         int64         `gorm:"column:input_tokens" json:"input_tokens"`
	OutputTokens        int64         `gorm:"column:output_tokens" json:"output_tokens"`
	TotalTokens         int64         `gorm:"column:total_tokens" json:"total_tokens"`
	RunCount            int64         `gorm:"column:run_count" json:"run_count"`
	// EstimatedCostUSD 是這個分組底下所有紀錄的價格快照（logs.price）算出來的
	// 費用總和；這組裡任何一筆沒有價格快照（self_hosted／openrouter 自訂
	// model 名稱、或還沒回填的舊資料）就不計入這個總和，SUM 會自動跳過 NULL，
	// 不會因為缺一筆資料就讓整組變成算不出來——nil 只代表這組底下完全沒有任何
	// 一筆抓得到價格的紀錄。
	EstimatedCostUSD *float64 `gorm:"column:estimated_cost_usd" json:"estimated_cost_usd,omitempty"`
}

// AgentUsageLogRow 是單次執行的明細，StoryTitle/LoreTitle 兩者互斥，依該次執行是故事還是世界觀設定而定。
type AgentUsageLogRow struct {
	ID           uint64    `gorm:"column:id" json:"id"`
	CreatedAt    time.Time `gorm:"column:created_at" json:"created_at"`
	ModelName    string    `gorm:"column:model_name" json:"model_name"`
	InputTokens  int       `gorm:"column:input_tokens" json:"input_tokens"`
	OutputTokens int       `gorm:"column:output_tokens" json:"output_tokens"`
	TotalTokens  int       `gorm:"column:total_tokens" json:"total_tokens"`
	StoryTitle   *string   `gorm:"column:story_title" json:"story_title,omitempty"`
	LoreTitle    *string   `gorm:"column:lore_title" json:"lore_title,omitempty"`
	// ModelPrice 讀自 logs.price——執行當下寫入的單價快照，不是即時查目前價目表
	// （見 AgentUsageLog.Price 的說明）。self_hosted／openrouter 自訂 model 名稱
	// 或當時查不到價格就是 nil，不猜成本。純內部欄位，不直接暴露給前端，只用來
	// 算 EstimatedCostUSD。
	ModelPrice       *string  `gorm:"column:model_price" json:"-"`
	EstimatedCostUSD *float64 `gorm:"-" json:"estimated_cost_usd,omitempty"`
	// InputTokenPriceUSD／OutputTokenPriceUSD 是從 ModelPrice 解析出來、每 token
	// 的美金單價，跟 EstimatedCostUSD 一起給前端組「輸入token數×單價+輸出token
	// 數×單價＝總額」這行計算式用，純顯示用途，不是分開算費用的另一套邏輯。
	InputTokenPriceUSD  *float64 `gorm:"-" json:"input_token_price_usd,omitempty"`
	OutputTokenPriceUSD *float64 `gorm:"-" json:"output_token_price_usd,omitempty"`
}

type UserProfileOutput struct {
	UserID                  uint64                `json:"user_id"`
	PenName                 string                `json:"pen_name"`
	Bio                     string                `json:"bio,omitempty"`
	UseDefaultAvatar        bool                  `json:"use_default_avatar"`
	AvatarURL               string                `json:"avatar_url,omitempty"`
	SNSLinks                SNSLinks              `json:"sns_links,omitempty"`
	SNSPrivateKeys          []string              `json:"sns_private_keys"`
	HideFavoriteProjects    bool                  `json:"hide_favorite_projects"`
	HideFavoriteAuthors     bool                  `json:"hide_favorite_authors"`
	AutoSaveEnabled         bool                  `json:"auto_save_enabled"`
	AutoSaveIntervalMinutes int                   `json:"auto_save_interval_minutes"`
	CreatedAt               time.Time             `json:"created_at"`
	Profiles                []AuthorProfileOutput `json:"profiles"`
}

type FavoriteAuthorOutput struct {
	AuthorIdentityOutput
	ProjectCount    uint64  `json:"project_count"`
	StoryCount      uint64  `json:"story_count"`
	ImageStoryCount uint64  `json:"image_story_count"`
	RatingCount     uint64  `json:"rating_count"`
	AverageRating   float64 `json:"average_rating"`
	FollowerCount   uint64  `json:"follower_count"`
	Hidden          bool    `json:"hidden,omitempty"`
	// As 是本人以哪個筆名追蹤這位作家（只在本人自己的追蹤列表輸出）；本人身份追蹤留空
	As string `json:"as,omitempty"`
	// ShowFavorites 只有本人身份的作者頁為 true；額外筆名的作者頁不公開收藏分頁。
	ShowFavorites bool `json:"show_favorites,omitempty"`
	IsOwner       bool `json:"is_owner,omitempty"`
}

type ProjectOutput struct {
	Project
	AverageRating  float64  `gorm:"-" json:"average_rating"`
	RatingCount    uint64   `gorm:"-" json:"rating_count"`
	FavoriteCount  uint64   `gorm:"-" json:"favorite_count"`
	FavoriteHidden bool     `gorm:"-" json:"favorite_hidden,omitempty"`
	IsFavorite     bool     `gorm:"-" json:"is_favorite"`
	TagList        []string `gorm:"-" json:"tags"`
	Stories        []Story  `gorm:"-" json:"stories,omitempty"`
	// Lores／LoreCollections 只有公開閱讀頁（PublicProject／SharedProject）會填：
	// 已公開的設定與它們所屬的設定集，讓作品首頁「設定」Tab 與設定頁不用再另外呼叫 API。
	Lores           []Lore           `gorm:"-" json:"lores,omitempty"`
	LoreCollections []LoreCollection `gorm:"-" json:"lore_collections,omitempty"`
	// Volumes 讓閱讀頁／工作台故事列表可以把 Stories 依冊分組顯示，不需要另外呼叫
	// 只給登入使用者用的 /projects/:project/volumes。
	Volumes []Story               `gorm:"-" json:"volumes,omitempty"`
	Authors []ProjectAuthorOutput `gorm:"-" json:"authors,omitempty"`
	// IsOwner 只在公開閱讀頁告訴登入者「這是不是自己的專案」，不含帳號 id。
	IsOwner bool `gorm:"-" json:"is_owner,omitempty"`
	// 底下四個只有 Service.Project（單一專案詳情，工作台側邊欄用）才會填，專案
	// 列表／閱讀頁共用的 projectOutput 不會算這幾個查詢，避免列表頁一次組多筆
	// 專案時被拖慢。
	LoreCount               uint64 `gorm:"-" json:"lore_count"`
	LoreUncategorizedCount  uint64 `gorm:"-" json:"lore_uncategorized_count"`
	AssetCount              uint64 `gorm:"-" json:"asset_count"`
	AssetUncategorizedCount uint64 `gorm:"-" json:"asset_uncategorized_count"`
	// CoverAssetPublicID／CoverURL 由 finalizeProjectOutputs 批次補上；CoverURL
	// 是當下才簽的 CloudFront 網址，有時效，前端不落地存。
	CoverAssetPublicID string `gorm:"-" json:"cover_asset_public_id,omitempty"`
	CoverURL           string `gorm:"-" json:"cover_url,omitempty"`
	// CoverLayout／CoverFocalPoint 是從 Project.DisplaySettings 攤平出來、補完預設值的結果
	// （見 outputProject），前端不用自己處理「沒設定時要 fallback 成什麼」。
	CoverLayout     ProjectCoverLayout     `gorm:"-" json:"cover_layout"`
	CoverFocalPoint ProjectCoverFocalPoint `gorm:"-" json:"cover_focal_point"`
}

// AccountLimitsOutput 是 GET /storyteller/limits 回傳的帳號配額快照，讓前端
// 一次拿到所有跟目前使用者有關的配額數字，決定「建立專案」之類的按鈕要不要
// disabled，不用等後端拒絕才知道。
//
// 欄位命名不帶 Free／Pro 前綴——那是 service/storyteller/limits.go 裡內部
// 常數的命名慣例（區分帳號方案用），這裡是對外的 API 形狀，不管以後方案怎麼
// 分，這個 struct 都不需要跟著改，service 層只是換一組數字填進來而已。
type AccountLimitsOutput struct {
	// Unlimited 表示這個帳號不受配額限制；此時各 MaxXxx 是實質無上限的大數字，
	// 前端顯示「不限」而不是把那個數字印出來。
	Unlimited bool `json:"unlimited"`
	// MaxProjects／CurrentProjects 是可建立的專案數上限與目前專案數。
	MaxProjects     int   `json:"max_projects"`
	CurrentProjects int64 `json:"current_projects"`
	// MaxStorageBytes／CurrentStorageBytes 是「整個帳號」的儲存空間上限與目前用量
	// （所有未刪除專案的 Asset 檔案大小加總）。
	MaxStorageBytes     int64  `json:"max_storage_bytes"`
	CurrentStorageBytes uint64 `json:"current_storage_bytes"`
	// MaxProfiles／CurrentProfiles 是額外筆名數量上限與目前用量（不含本人身份）。
	MaxProfiles     int   `json:"max_profiles"`
	CurrentProfiles int64 `json:"current_profiles"`
	// Projects 是各專案的用量明細，依佔用空間由大到小排。
	Projects []AccountProjectUsageOutput `json:"projects"`
}

// AccountProjectUsageOutput 是額度頁「各專案用量」的一列，同時是
// Repository.ProjectAssetUsages 的查詢結果列。
type AccountProjectUsageOutput struct {
	PublicID     string `gorm:"column:public_id" json:"public_id"`
	Name         string `gorm:"column:name" json:"name"`
	AssetCount   int64  `gorm:"column:asset_count" json:"asset_count"`
	StorageBytes uint64 `gorm:"column:storage_bytes" json:"storage_bytes"`
}

// ProjectAuthorOutput 只在故事閱讀頁（PublicProject／SharedProject）才會帶
// FollowerCount——那兩個入口單獨補查一次作者收藏數；其餘會共用 projectOutput 的
// 專案列表／編輯頁不會多跑這個查詢，FollowerCount 留 nil，前端就不會顯示這個數字。
type ProjectAuthorOutput struct {
	AuthorIdentityOutput
	FollowerCount *uint64 `json:"follower_count,omitempty"`
}
