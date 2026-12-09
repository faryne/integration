export interface StorytellerProject {
  id: number;
  public_id: string;
  user_id?: number;
  name: string;
  slug: string;
  description: string;
  visibility: "public" | "unlisted" | "private";
  rating: "general" | "guidance" | "restricted";
  tags: string[];
  share_token: string;
  rating_count: number;
  average_rating: number;
  favorite_count: number;
  favorite_hidden?: boolean;
  created_at: string;
  updated_at: string;
  stories?: StorytellerStory[];
  // 讓閱讀頁／工作台故事列表可以把 stories 依冊分組顯示，不用另外呼叫只給登入者用的 API。
  volumes?: StorytellerStory[];
  // 只有公開閱讀頁（public／shared project）會帶：已公開的設定與它們所屬的設定集
  lores?: StorytellerLore[];
  lore_collections?: Pick<
    StorytellerLoreCollection,
    "public_id" | "name" | "description" | "sort"
  >[];
  authors?: StorytellerAuthorIdentity[];
  is_owner?: boolean;
  // 底下四個只有單一專案詳情（工作台側邊欄「全部設定」「全部資產」「未分類」
  // 用）才會有值，專案列表／閱讀頁不會帶。
  lore_count?: number;
  lore_uncategorized_count?: number;
  asset_count?: number;
  asset_uncategorized_count?: number;
  // 封面資產 public_id；cover_url 是當下簽名、有時效，不要落地存。
  cover_asset_public_id?: string;
  cover_url?: string;
  // 作品首頁封面版型：split 是通用圖文分區，immersive 是創作者主動選用的全幅 Hero。
  // 後端已補完預設值（沒設定過也一定有值），不用再自己 fallback。
  cover_layout: "split" | "immersive";
  // 封面裁切時要保留的焦點，正規化座標（0～1，左上為原點）；後端已補完預設值。
  cover_focal_point: { x: number; y: number };
}

// GET /storyteller/limits 的回應：跟目前使用者有關的帳號配額快照，給「建立
// 專案」「上傳資產」之類的按鈕在送出前先判斷要不要 disabled 用，不用等後端
// 拒絕才知道超過上限。
export interface StorytellerAccountLimits {
  // 不受配額限制的帳號：各 max_* 是實質無上限的大數字，畫面顯示「不限」。
  unlimited: boolean;
  max_projects: number;
  current_projects: number;
  // 儲存空間以「整個帳號」為單位：所有專案的資產檔案大小加總。
  max_storage_bytes: number;
  current_storage_bytes: number;
  max_profiles: number;
  current_profiles: number;
  // 各專案的用量明細，依佔用空間由大到小排（額度頁用）。
  projects: StorytellerProjectUsage[];
}

export interface StorytellerProjectUsage {
  public_id: string;
  name: string;
  asset_count: number;
  storage_bytes: number;
}

export interface StorytellerAgent {
  id: number;
  user_id: number;
  name: string;
  default_prompt: string;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface StorytellerProviderAPIKey {
  id: number;
  provider: string;
  label: string;
  endpoint: string;
  last_tested_at: string | null;
  last_test_ok: boolean | null;
  created_at: string;
  updated_at: string;
}

export interface StorytellerProviderAPIKeyRequest {
  provider: string;
  label: string;
  endpoint?: string;
  api_key: string;
}

export interface StorytellerProviderAPIKeyUpdateRequest {
  label: string;
  endpoint?: string;
  api_key?: string;
}

export interface StorytellerProviderAPIKeyModel {
  id: number;
  provider_apikey_id: number;
  name: string;
  sort: number;
  created_at: string;
  updated_at: string;
}

export interface StorytellerProviderAPIKeyModelRequest {
  name: string;
}

export interface StorytellerPersonalAccessToken {
  id: number;
  label: string;
  token_prefix: string;
  last_used_at: string | null;
  expires_at: string | null;
  created_at: string;
}

export interface StorytellerPersonalAccessTokenRequest {
  label: string;
  expires_in_days?: number;
}

// 明碼 token 只在建立當下回傳一次，之後只查得到 StorytellerPersonalAccessToken。
export interface StorytellerPersonalAccessTokenCreated extends StorytellerPersonalAccessToken {
  token: string;
}

// 「開發者 › OAuth Token」頁的一列：使用者 × 應用程式的一次授權。
export interface StorytellerOAuthGrant {
  public_id: string;
  client_name: string;
  redirect_host: string;
  last_used_at: string | null;
  refresh_expires_at: string;
  created_at: string;
}

// 授權頁網址上的 OAuth 參數；approve 只在使用者按下允許／拒絕時送出。
export interface StorytellerOAuthAuthorizeParams {
  response_type: string;
  client_id: string;
  redirect_uri: string;
  code_challenge: string;
  code_challenge_method: string;
  state: string;
  resource: string;
}

export interface StorytellerOAuthAuthorizePreview {
  client_id: string;
  client_name: string;
  redirect_host: string;
  // 不為空代表 client 正確但其他參數有誤，依 OAuth 規範直接把錯誤帶回應用程式
  error_redirect_to?: string;
}

export interface StorytellerOAuthAuthorizeResult {
  client_id: string;
  client_name: string;
  approved: boolean;
  redirect_to: string;
}

export interface StorytellerAgentModelOption {
  id: number;
  name: string;
  label: string;
  description: string;
  price: string;
}

export interface StorytellerAgentProviderModels {
  provider: string;
  label: string;
  models: StorytellerAgentModelOption[];
  allow_custom_model: boolean;
}

export interface StorytellerAgentPromptVersion {
  id: number;
  agent_id: number;
  name: string;
  default_prompt: string;
  created_at: string;
  updated_at: string;
}

export interface StorytellerStory {
  id: number;
  public_id: string;
  project_id: number;
  // 所屬冊（另一筆 is_volume=true 的故事）的 public_id 對應 id；NULL 代表未分冊或本身就是一冊。
  parent_id: number | null;
  // 是否為冊——只有標題、不使用內容欄位的容器故事。
  is_volume: boolean;
  // text=一般文字故事；image=圖像作品（「話」），latest_content 是 JSON（頁面陣列），
  // 不是 markdown，不要直接當文字渲染。建立後不可變更。
  content_type: "text" | "image";
  title: string;
  summary: string;
  status: "draft" | "completed";
  sort: number;
  latest_content: string;
  latest_version_id: number | null;
  word_count: number;
  created_at: string;
  updated_at: string;
  // 只有存檔（PUT）的回應才有意義：這次存檔帶的 base_version_id 已經不是最新版本，
  // 但內容照樣存成新版本，沒有被拒絕；GET 回來的資料不會有這個欄位。
  version_conflict?: boolean;
  authors?: StorytellerAuthorIdentity[];
  profile_ids?: number[];
}

export interface StorytellerStoryVolumeRequest {
  title: string;
  // 跟 StorytellerStoryRequest.sort 一樣，每次存檔都要帶目前值，不是只有拖曳排序才送。
  sort: number;
  // 冊本身的公開／未公開狀態。關閉（draft）時，底下所有故事一律不對外顯示。
  status: "draft" | "completed";
  // 給讀者看的說明文字。
  summary: string;
}

// StorytellerStoryImagePage 是「話」（content_type=image 的故事）JSON 內容裡的單一頁面，
// 讀取時由後端簽好 image_url 才回傳，不是存在 DB 裡的原始形狀。
export interface StorytellerStoryImagePage {
  id: string;
  // 只有作者本人的管理頁（useStorytellerImageStoryPages）會有值，公開／分享閱讀頁
  // 不會回傳——編輯既有話時用來重組完整 JSON 存回去，不用重新上傳沒改過的頁面。
  key?: string;
  asset_public_id?: string;
  image_url: string;
  description: string;
  sort: number;
}

export interface StorytellerImagePageUploadOutput {
  key: string;
  upload_url: string;
  tagging: string;
}

export interface StorytellerAsset {
  id: number;
  public_id: string;
  project_id: number;
  collection_id?: string;
  asset_type: "image" | "audio" | "video";
  mime_type: string;
  file_ext: string;
  file_size: number;
  metadata: Record<string, unknown>;
  original_filename: string;
  title: string;
  alt_text: string;
  description: string;
  preview_url: string;
  reference_count: number;
  created_at: string;
  updated_at: string;
}

export interface StorytellerAssetCollection {
  id: number;
  public_id: string;
  project_id: number;
  name: string;
  description: string;
  sort: number;
  asset_count: number;
  created_at: string;
  updated_at: string;
}

export interface StorytellerAssetCollectionRequest {
  name: string;
  description: string;
  sort: number;
}

export interface StorytellerAssetPage {
  assets: StorytellerAsset[];
  total_count: number;
  page: number;
  page_size: number;
}

export interface StorytellerAssetUploadOutput {
  key: string;
  upload_url: string;
  content_type: string;
  original_filename: string;
  tagging: string;
}

export interface StorytellerAssetReplaceOutput {
  pending_key: string;
  upload_url: string;
  mime_type: string;
  filename: string;
  tagging: string;
}

export interface StorytellerAssetUpdateRequest {
  title: string;
  alt_text: string;
  description: string;
  metadata: Record<string, unknown>;
}

export interface StorytellerStoryVolumeEvent {
  id: number;
  story_id: number;
  story_public_id: string;
  story_title: string;
  from_volume_id: number | null;
  to_volume_id: number | null;
  created_at: string;
}

export interface StorytellerStoryVolumeActivity {
  events: StorytellerStoryVolumeEvent[];
  versions: StorytellerStoryVersion[];
}

export interface StorytellerStoryVersion {
  id: number;
  story_id: number;
  title: string;
  summary: string;
  content: string;
  source: string;
  // 這個版本是「回復到某個舊版本」產生的，記錄回復的來源版本；一般存檔不會有值。
  reverted_from_version_id: number | null;
  // 存檔當下 base_version_id 已經不是最新版本，記錄當時真正最新的那個版本。
  conflicted_with_version_id: number | null;
  word_count: number;
  created_at: string;
  updated_at: string;
}

// line_id 對文字故事是行號的字串形式（"0"、"12"...），對圖片故事（話）是頁面 id。
// story_version_id 只有文字書籤會有值——圖片頁面 id 不隨版本變動，不綁定特定版本。
export interface StorytellerStoryBookmark {
  id: number;
  user_id: number;
  story_id: number;
  story_version_id?: number | null;
  line_id: string;
  created_at: string;
  updated_at: string;
}

export interface StorytellerStoryBookmarkWithStory {
  id: number;
  story_id: number;
  story_public_id: string;
  story_title: string;
  content_type: "text" | "image";
  story_version_id?: number | null;
  latest_story_version_id?: number;
  line_id: string;
  line_preview?: string;
  page_sort?: number;
  thumbnail_url?: string;
  created_at: string;
}

export interface StorytellerLore {
  id: number;
  public_id: string;
  project_id: number;
  collection_id?: string;
  title: string;
  // draft＝只有作者看得到，completed＝對讀者公開
  status: "draft" | "completed";
  // 給讀者看的設定摘要
  summary: string;
  // 含劇透：讀者沒讀完 depends_on 就要先確認才能看（沒有依賴時一律要確認）
  is_spoiler: boolean;
  // 公開閱讀頁只帶讀者讀得到的依賴對象；作者端帶完整清單
  depends_on?: StorytellerLoreDependency[];
  latest_content: string;
  latest_version_id: number | null;
  word_count: number;
  created_at: string;
  updated_at: string;
  version_conflict?: boolean;
}

export interface StorytellerLoreVersion {
  id: number;
  lore_id: number;
  title: string;
  content: string;
  source: string;
  reverted_from_version_id: number | null;
  conflicted_with_version_id: number | null;
  word_count: number;
  created_at: string;
  updated_at: string;
}

export interface StorytellerLoreCollection {
  id: number;
  public_id: string;
  project_id: number;
  name: string;
  description: string;
  sort: number;
  lore_count: number;
  created_at: string;
  updated_at: string;
}

export interface StorytellerProjectRanking {
  ranking?: number | null;
}

export type StorytellerSNSType =
  | "x"
  | "facebook"
  | "instagram"
  | "threads"
  | "website"
  | "plurk"
  | "bahamut"
  | "discord"
  | "youtube";

export interface StorytellerAuthorIdentity {
  pen_name: string;
  bio?: string;
  use_default_avatar: boolean;
  avatar_url?: string;
  sns_links?: Record<string, string>;
  created_at: string;
  follower_count?: number;
}

export interface StorytellerAuthorProfile extends StorytellerAuthorIdentity {
  id: number;
  // 這個筆名目前的動態數；刪筆名時一起刪除，確認視窗會提示
  post_count?: number;
  // sns_links 裡設成「僅自己」的 key；只有本人看的輸出才有
  sns_private_keys?: string[];
}

export interface StorytellerUserProfile extends StorytellerAuthorIdentity {
  user_id: number;
  // sns_links 裡設成「僅自己」的 key；只有本人看的輸出才有
  sns_private_keys?: string[];
  hide_favorite_projects: boolean;
  hide_favorite_authors: boolean;
  auto_save_enabled: boolean;
  auto_save_interval_minutes: number;
  profiles: StorytellerAuthorProfile[];
}

export interface StorytellerFavoriteAuthor extends StorytellerAuthorIdentity {
  project_count: number;
  story_count: number;
  image_story_count: number;
  rating_count: number;
  average_rating: number;
  follower_count: number;
  hidden?: boolean;
  // 本人以哪個筆名追蹤這位作家（只在自己的追蹤列表出現）；本人身份追蹤沒有這個欄位
  as?: string;
  show_favorites?: boolean;
  is_owner?: boolean;
}

// 讀者工作台「書架」的作品列：追蹤中的作品與讀過的作品併成一份，一部一列。
// status 由後端算好：updated＝追蹤中且有上次閱讀之後才發佈的章節、reading＝讀到一半、
// unread＝追蹤了還沒讀、done＝已發佈的章節都讀完。
export type StorytellerLibraryWorkStatus =
  | "updated"
  | "reading"
  | "unread"
  | "done";

export interface StorytellerLibraryWork {
  project: StorytellerProject;
  followed: boolean;
  status: StorytellerLibraryWorkStatus;
  // 上次讀到哪一話；讀過的章節都已下架時沒有這個欄位
  last_read?: {
    story_public_id: string;
    title: string;
    progress: number;
    read_at: string;
  };
  // 新章節：指向最早的那一話，count 是新章節總數
  update?: {
    story_public_id: string;
    title: string;
    published_at: string;
    count: number;
  };
}

// 書架的作者列：追蹤的作者＋最新一則貼文的摘要（劇透／R18 後端已遮蔽）
export interface StorytellerLibraryAuthor extends StorytellerFavoriteAuthor {
  latest_post?: {
    public_id: string;
    excerpt: string;
    created_at: string;
    fresh: boolean;
  };
}

// 書籤總覽的一組：一部作品與讀者在這部作品底下的所有書籤
export interface StorytellerLibraryBookmarkGroup {
  project: StorytellerProject;
  bookmarks: StorytellerStoryBookmarkWithStory[];
}

// 作者頁追蹤按鈕的狀態：favorited 只看本人身份；following_as 是本人以哪些筆名追蹤這位作者
export interface StorytellerAuthorFavoriteStatus {
  favorited: boolean;
  following_as: string[];
}

export interface StorytellerAuthorProfileRequest {
  pen_name: string;
  bio: string;
  use_default_avatar: boolean;
  avatar_url: string;
  sns_links: Record<string, string>;
  // 省略＝不變更目前的可見性設定
  sns_private_keys?: string[];
}

export interface StorytellerProjectRequest {
  name: string;
  slug: string;
  description: string;
  visibility: "public" | "unlisted" | "private";
  rating: "general" | "guidance" | "restricted";
  tags: string[];
  // cover_layout／cover_focal_point 省略＝不變更目前設定（PUT 是整包覆蓋，像首頁切
  // 公開狀態這類只想改別的欄位的呼叫端不會帶這兩個欄位，不能因為沒帶就被清空）。
  cover_layout?: "split" | "immersive";
  cover_focal_point?: { x: number; y: number };
  // 省略＝不變更現有封面；空字串＝清除；非空＝設為該資產。
  cover_asset_public_id?: string;
}

// Agent 是使用者自建的 skill：名稱（/<名稱> 指令）加人設。provider／model／key 是每次送出時的請求欄位。
export interface StorytellerAgentRequest {
  name: string;
  default_prompt: string;
}

export type StorytellerAgentRunMode =
  | "rewrite_selection"
  | "expand_selection"
  | "translate_selection"
  | "continue_chapter"
  | "custom_selection";

// 使用者在需求裡用 @ 引用、由前端解析好的一筆故事／設定集。
export interface StorytellerAgentRunReference {
  kind: "story" | "lore";
  title: string;
  token: string;
  content: string;
}

// AI 助理唯一的送出請求體：一般對話與內建 skill（/rewrite 等）共用，差別只在 skill 有沒有值。
// 全部非同步——回應只是「已落地、處理中」的確認（帶 chat_id），結果要輪詢 chat 取得。
export interface StorytellerAgentSubmitRequest {
  // 這次對話掛在哪裡：project 必填，story／lore 二選一（由 useSubmitStorytellerAgent 依 targetKind 帶入）。
  project_public_id: string;
  story_public_id?: string;
  lore_public_id?: string;
  // 內建 skill（/rewrite 等）；空／未帶＝一般對話。
  skill?: StorytellerAgentRunMode;
  // 使用者自建的 skill（storyteller_agents 的一筆，人設放在 DefaultPrompt）——只有使用者用
  // /<名稱> 明確指定時才帶；沒有「目前選中的 Agent」，chip 只是插入 /<名稱> 的捷徑。
  persona_agent_id?: number;
  // 使用者這次輸入的需求（前端通常已在開頭帶一行「> 回覆 XXX：摘要」的引言）。
  task: string;
  // 以下三個只給 skill 用：編輯器未儲存的全文、選取的文字、需求裡 @ 引用的故事／設定集。
  full_content?: string;
  selected_content?: string;
  references?: StorytellerAgentRunReference[];
  // 使用者按「回覆」時，被回覆那則訊息（或被否決提案）的完整內容；不帶代表不是在回覆任何訊息。
  reply_content?: string;
  // 持久化用短參照；這輪 provider prompt 仍看 reply_content。
  reply_reference?: StorytellerAgenticReplyReferenceRequest;
  // 這次呼叫用哪把 key、哪個 model：純 session 選擇，送出時必填。
  provider_apikey_id: number;
  model_name: string;
}

export interface StorytellerAgentRunUsage {
  input_tokens?: number;
  output_tokens?: number;
  total_tokens?: number;
}

export const STORYTELLER_ASSISTANT_EXPRESSIONS = [
  "neutral",
  "attentive",
  "thinking",
  "pleased",
  "concerned",
  "tangled",
] as const;

export type StorytellerAssistantExpression =
  (typeof STORYTELLER_ASSISTANT_EXPRESSIONS)[number];

// 呼叫端組出的送出內容：目標（project／story／lore）由 hook 依所在頁面補上。
export type StorytellerAgentSubmitInput = Omit<
  StorytellerAgentSubmitRequest,
  "project_public_id" | "story_public_id" | "lore_public_id"
>;

export interface StorytellerAgenticReplyReferenceRequest {
  kind: "message" | "proposal";
  message_id?: number;
  proposal_public_id?: string;
  summary?: string;
}

export interface StorytellerAgenticToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface StorytellerAgenticToolResult {
  content: string;
  error?: string;
}

export interface StorytellerAgenticStep {
  tool_calls: StorytellerAgenticToolCall[];
  results: StorytellerAgenticToolResult[];
}

// 這輪對話裡 agent 想呼叫、但被攔下來、還沒真的執行的寫入類工具呼叫，已經是
// 後端持久化的資料列（不再是純快照）：public_id 用來呼叫
// useApplyStorytellerAgentProposal／useRejectStorytellerAgentProposal，status
// 是後端當下的真實狀態，重新整理頁面也不會跑掉。
export interface StorytellerAgenticProposal {
  public_id: string;
  tool_call_id: string;
  tool_name: string;
  arguments: Record<string, unknown>;
  status: "pending" | "applied" | "rejected";
}

// 局部改內容類提案（patch／search_replace／章節工具）套用後的完整結果，由後端
// 用跟真正套用相同的函式算出來、不寫入；前端拿來跟編輯區目前內容畫 diff。
export interface StorytellerAgenticProposalPreview {
  title: string;
  summary: string;
  content: string;
}

export interface StorytellerAgenticQueryResponse {
  // 這輪對話落地的 chat id，不管有沒有拿到回覆都會帶——用來讓即時樂觀更新的
  // 泡泡也能顯示「重送」，並在背景重新整理歷史時用這個值去重，避免同一輪對話
  // 因為 pending 訊息被重新抓到而重複顯示。
  chat_id?: number;
  user_message_id?: number;
  assistant_message_id?: number;
  // 這輪對話在 DB 裡的真實狀態——in_progress 是 provider 還在處理，pending
  // 才是已經中斷或失敗、可以重送。
  chat_status?: "pending" | "in_progress" | "completed";
  provider: string;
  model_name: string;
  result: string;
  expression?: StorytellerAssistantExpression;
  steps: StorytellerAgenticStep[];
  proposals: StorytellerAgenticProposal[];
  usage?: StorytellerAgentRunUsage;
  // 非空代表這輪對話撞到步數上限被強制中止，沒有真的拿到最終答案，但其餘欄位
  // 仍然是累積到中止那刻的真實資料，不是空殼——當成「部分結果＋警告」呈現。
  warning?: string;
}

export interface StorytellerAgenticChatResponse {
  chat_id: number;
  chat_status: "pending" | "in_progress" | "completed";
  messages: StorytellerStoryChatMessage[];
}

export type StorytellerAssistantMemoryScope = "project" | "story" | "lore";

export type StorytellerAssistantMemoryKind =
  "preference" | "instruction" | "decision" | "context";

export interface StorytellerAssistantMemoryDraft {
  public_id: string;
  status: "in_progress" | "completed" | "failed" | "confirmed";
  should_remember?: boolean;
  memory_name?: string;
  scope_type?: StorytellerAssistantMemoryScope;
  kind?: StorytellerAssistantMemoryKind;
  tags: string[];
  content?: string;
  priority?: number;
  error_message?: string;
  supersedes_public_id?: string;
  superseded_memory?: StorytellerAssistantMemory;
}

export interface StorytellerAssistantMemoryGenerateRequest {
  provider_apikey_id: number;
  model_name: string;
}

export interface StorytellerAssistantMemoryConfirmRequest {
  memory_name: string;
  scope_type: StorytellerAssistantMemoryScope;
  kind: StorytellerAssistantMemoryKind;
  tags: string[];
  content: string;
  priority: number;
  is_pinned: boolean;
  skip_supersede?: boolean;
}

export type StorytellerAssistantMemoryUpdateRequest = Omit<
  StorytellerAssistantMemoryConfirmRequest,
  "skip_supersede"
>;

export interface StorytellerAssistantMemory {
  public_id: string;
  memory_name?: string;
  scope_type: StorytellerAssistantMemoryScope;
  target_public_id?: string;
  target_name?: string;
  kind: StorytellerAssistantMemoryKind;
  tags: string[];
  content: string;
  priority: number;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
}

export interface StorytellerAssistantMemoryPage {
  memories: StorytellerAssistantMemory[];
  total_count: number;
  page: number;
  page_size: number;
}

export interface StorytellerAgenticReferenceContentResponse {
  content: string;
}

export interface StorytellerStoryChatMessage {
  id: number;
  chat_id: number;
  // 這則訊息所屬 chat 目前的狀態——in_progress 代表 provider 還在處理，
  // pending 代表已經中斷或失敗，這種 user 訊息底下可以顯示「重送」按鈕；
  // completed 代表已經有回覆了。
  chat_status: "pending" | "in_progress" | "completed";
  role: "system" | "user" | "assistant";
  content: string;
  metadata?: string;
  // 這則訊息（如果是 assistant 那輪 agentic 問答的一部分）當初提出過的寫入提案，
  // 直接帶最新狀態，不用再從 metadata 解析一份可能過期的快照。
  proposals?: StorytellerAgenticProposal[];
  created_at: string;
  updated_at: string;
}

export interface StorytellerStoryChatMessagePage {
  items: StorytellerStoryChatMessage[];
  total: number;
  page: number;
  per_page: number;
}

// 分組依 project -> story/lore，不再依 Agent（見 Phase1至7工作項規劃.md
// Phase 8.7）；story_id／lore_id 互斥，兩者皆空代表這筆用量記錄關聯不到任何
// 故事或設定集。
export interface StorytellerAgentUsageSummaryRow {
  provider_apikey_id: number;
  provider: string;
  provider_apikey_label: string;
  project_id: number | null;
  project_public_id?: string;
  project_name?: string;
  story_id: number | null;
  story_public_id?: string;
  story_title?: string;
  lore_id: number | null;
  lore_public_id?: string;
  lore_title?: string;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  run_count: number;
  // 這組底下所有紀錄的價格快照算出來的費用總和；組裡任何一筆沒有價格快照
  // （self_hosted／openrouter 自訂 model 名稱、或還沒回填的舊資料）就不計入，
  // 缺值不代表 0 元，是「這組完全沒有任何一筆抓得到價格」。
  estimated_cost_usd?: number;
}

export interface StorytellerAgentUsageLogRow {
  id: number;
  created_at: string;
  model_name: string;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  story_title?: string;
  lore_title?: string;
  // 用執行當下的單價快照算出來的估算費用；只有固定模型清單的供應商
  // （claude/openai/gemini/grok）才查得到單價，self_hosted／openrouter 自訂
  // model 名稱沒有可靠價格，這裡就不會有值。
  estimated_cost_usd?: number;
  // 算 estimated_cost_usd 用的每 token 美金單價，純顯示用途（組計算式給使用者
  // 核對），不是另外一套算法。
  input_token_price_usd?: number;
  output_token_price_usd?: number;
}

export interface StorytellerAgentUsageLogPage {
  items: StorytellerAgentUsageLogRow[];
  total: number;
  page: number;
  per_page: number;
}

// 只改排序／狀態／冊隸屬的局部更新（PATCH，故事與冊共用），不送內文、不寫版本；省略的欄位不動。
export interface StorytellerStoryPatchRequest {
  sort?: number;
  status?: "draft" | "completed";
  // 目標冊的 public_id；空字串代表移出冊。冊本身不能帶。
  parent_id?: string;
  // 署名（0＝本人）；冊沒有署名
  profile_ids?: number[];
}

// 設定的屬性異動（PATCH，不寫版本、不進編輯歷史）；collection_id 空字串＝未歸類
export interface StorytellerLorePatchRequest {
  status?: "draft" | "completed";
  collection_id?: string;
}

export interface StorytellerStoryRequest {
  title: string;
  summary: string;
  status: "draft" | "completed";
  sort: number;
  content: string;
  save_trigger?: "auto" | "manual" | "agent_apply";
  // 帶入目前手上內容對應的版本 id；若這篇故事的最新版本已經不是這個 id，
  // 後端會拒絕這次存檔並回 409，代表內容被別的地方（例如 MCP 工具）動過。
  base_version_id?: number;
  // 所屬冊的 public_id；空字串或不帶代表移出冊／不分冊。只能指向一冊，後端會驗證。
  parent_id?: string;
  // 只有建立時會用到（text=一般文字故事，image=圖像作品），更新時後端會忽略此欄位。
  content_type?: "text" | "image";
  profile_ids?: number[];
}

export interface StorytellerLoreRequest {
  title: string;
  content: string;
  save_trigger?: "auto" | "manual" | "agent_apply";
  base_version_id?: number;
  collection_id?: string;
  // 省略＝不變更（自動存檔不帶，避免把已公開的設定改回草稿）
  status?: "draft" | "completed";
  summary?: string;
  // 同樣省略＝不變更；depends_on 傳空陣列代表清空
  is_spoiler?: boolean;
  depends_on?: StorytellerLoreDependency[];
}

// 劇透設定的依賴對象：故事（含圖像作品）或其他設定；title 只有讀取時會帶
export interface StorytellerLoreDependency {
  target_type: "story" | "lore";
  target_public_id: string;
  title?: string;
}

export interface StorytellerLoreCollectionRequest {
  name: string;
  description?: string;
  sort?: number;
}

export interface StorytellerUserProfileRequest {
  pen_name: string;
  bio: string;
  use_default_avatar: boolean;
  avatar_url: string;
  sns_links: Record<string, string>;
  // 省略＝不變更目前的可見性設定
  sns_private_keys?: string[];
  hide_favorite_projects: boolean;
  hide_favorite_authors: boolean;
  auto_save_enabled: boolean;
  auto_save_interval_minutes: number;
}

// 全站作品搜尋（GET /storyteller/search）的單筆結果，文字故事／圖像作品共用同一個形狀。
// 沒有 content_type 欄位：cover_image_url 有沒有值就代表是不是圖像作品，不用重複表達。
export interface StorytellerWorkSearchResult {
  story_public_id: string;
  project_public_id: string;
  project_slug: string;
  project_name: string;
  title: string;
  summary: string;
  tags: string[];
  rating: "general" | "guidance" | "restricted";
  author_pen_name: string[];
  cover_image_url?: string;
  updated_at: string;
}

// 全站作品搜尋「依專案分組」版本（GET /storyteller/search/projects）的單筆結果。
// matches 是這個專案裡命中的故事（最多幾篇，後端決定），matched_story_count 是
// 這個專案總共有幾篇故事命中——可能比 matches 顯示的還多。
export interface StorytellerProjectSearchResult {
  project_public_id: string;
  project_slug: string;
  project_name: string;
  rating: "general" | "guidance" | "restricted";
  tags: string[];
  author_pen_name: string[];
  cover_url?: string;
  matched_story_count: number;
  matches: StorytellerWorkSearchResult[];
}

export type StorytellerWorkspaceSearchKind =
  "story" | "lore" | "asset" | "memory";

// 登入後的工作台搜尋結果；與公開作品搜尋分開，允許命中私人草稿、設定、資產與記憶。
export interface StorytellerWorkspaceSearchResult {
  kind: StorytellerWorkspaceSearchKind;
  public_id: string;
  content_type?: "text" | "image";
  title: string;
  context: string;
  preview: string;
  location: string;
  collection_id?: string;
  updated_at: string;
}

/** 作者在編輯頁加的筆記型書籤，跟讀者閱讀頁的 StorytellerStoryBookmark 無關。 */
export interface StorytellerWritingBookmark {
  id: number;
  story_id?: number | null;
  lore_id?: number | null;
  user_id: number;
  marker_id: string;
  note: string | null;
  created_at: string;
  updated_at: string;
}

// 活動紀錄（稽核事件）；欄位與後端 AuditEventOutput 對應，只有 public ID 不含內部數字 ID。
export type StorytellerAuditSource = "web" | "api" | "mcp" | "cron";
export type StorytellerAuditOutcome = "success" | "denied" | "failed";
export type StorytellerAuditImportance = "low" | "normal" | "high";

export interface StorytellerAuditEvent {
  event_id: string;
  occurred_at: string;
  actor: { type: "user" | "system"; display_name?: string };
  source: StorytellerAuditSource;
  auth_method: "session" | "pat" | "oauth" | "none";
  credential: { public_id: string; label: string; revoked: boolean } | null;
  action: string;
  category: string;
  importance: StorytellerAuditImportance;
  target: { type: string; public_id: string; name?: string } | null;
  outcome: StorytellerAuditOutcome;
  summary: Record<string, unknown> | null;
  ip?: string;
  user_agent?: string;
  request_id?: string;
}

export interface StorytellerAuditEventPage {
  events: StorytellerAuditEvent[];
  next_cursor?: string;
  has_more: boolean;
  hot_from: string;
  write_delay_seconds: number;
}

export interface StorytellerAuditEventFilters {
  projects: Array<{ value: string; label?: string }>;
  categories: string[];
  credentials: Array<{ value: string; label?: string }>;
  sources: StorytellerAuditSource[];
  outcomes: StorytellerAuditOutcome[];
}

// 進階篩選條件；近期查詢與封存查詢共用同一組欄位，空字串代表不限制。
export interface StorytellerAuditAdvancedFilterValues {
  projectPublicId: string;
  category: string;
  source: string;
  outcome: string;
  credentialRef: string;
  includeLowImportance: boolean;
}

export interface StorytellerAuditEventQuery extends StorytellerAuditAdvancedFilterValues {
  // 時間範圍用 preset 表示，實際的 from 在送出請求時才換算，避免 query key 每秒變動；
  // custom 時用 customFrom／customTo（YYYY-MM-DD，依瀏覽器時區算整天）。
  range: "24h" | "7d" | "30d" | "custom";
  customFrom: string;
  customTo: string;
}

// 稽核封存查詢（P4）：3 個月以前的資料由 Athena 查 S3 封存檔，採非同步 job。
export interface StorytellerAuditArchiveMonths {
  archive_available: boolean;
  months: Array<{
    month: string;
    status: "available" | "purged";
  }>;
  retention_years: number;
  latest_archive_month?: string;
  max_span_months: number;
}

export interface StorytellerAuditArchiveFilters {
  project_public_id?: string;
  category?: string;
  source?: string;
  outcome?: string;
  credential_ref?: string;
  include_low_importance?: boolean;
}

export interface StorytellerAuditArchiveQuery {
  query_public_id: string;
  status: "queued" | "running" | "succeeded" | "failed" | "expired";
  month_from: string;
  month_to: string;
  filters: StorytellerAuditArchiveFilters;
  error_category?: string;
  scanned_bytes?: number;
  poll_after_ms: number;
  created_at: string;
  completed_at?: string;
}

export interface StorytellerAuditArchiveResults {
  events: StorytellerAuditEvent[];
  next_cursor?: string;
  has_more: boolean;
}
