import i18n from "i18next";
import {
  readerProjectBasePath,
  readerShareBasePath,
  readerStoryPath,
} from "@/helpers/storytellerReaderPaths.ts";

// 品牌名稱還沒定案，先集中在這裡管理——之後改名只要改這個常數，不用整個專案找字串取代。
export const STORYTELLER_APP_NAME = "SteamLoom";

// 站內 AI 助理開關（對應後端 STORYTELLER_AI_ASSISTANT_ENABLED）：2026-10-03 起刻意停用，
// 改以 MCP 為主要 AI 路徑；關閉時藏起編輯器「問 AI」、Skill／金鑰管理／用量報表入口，
// AI 相關 query 也不發請求。程式碼暫時保留，本機要測試時設 VITE_STORYTELLER_AI_ASSISTANT_ENABLED=true。
export const STORYTELLER_AI_ASSISTANT_ENABLED =
  import.meta.env.VITE_STORYTELLER_AI_ASSISTANT_ENABLED === "true";

// 專案公開範圍的中文名稱；專案卡片選單與稽核紀錄的欄位差異共用同一份，避免兩邊講法不同。
// 圖像作品上傳限制：跟後端 service/storyteller/upload.go 的
// maxImagePagesPerUpload／maxImagePageSizeBytes／allowedImagePageContentTypes 對應，
// 前端這邊只是先擋一次給使用者即時回饋，實際防濫用還是靠後端驗證。
export const STORYTELLER_IMAGE_PAGE_MAX_COUNT = 60;
export const STORYTELLER_IMAGE_PAGE_MAX_BYTES = 15 * 1024 * 1024;
export const STORYTELLER_IMAGE_PAGE_ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
];

// 雛形期留下的示範 Agent：StoryEditor 在 API 回傳空清單時拿來墊底，所以還不能刪。
export interface StorytellerAgent {
  id: string;
  name: string;
  purpose: string;
  projectCount: number;
  updatedAt: string;
  enabled: boolean;
}

export const storytellerAgents: StorytellerAgent[] = [
  {
    id: "ag-plot-doctor",
    name: "Plot Doctor",
    purpose: "檢查章節節奏、伏筆回收與角色動機一致性。",
    projectCount: 2,
    updatedAt: "2026-06-21T13:20:00+08:00",
    enabled: true,
  },
  {
    id: "ag-scene-continuator",
    name: "Scene Continuator",
    purpose: "依選取段落延伸下一段，保持既有敘事口吻。",
    projectCount: 3,
    updatedAt: "2026-06-19T16:05:00+08:00",
    enabled: true,
  },
  {
    id: "ag-lore-keeper",
    name: "Lore Keeper",
    purpose: "整理設定集、名詞表與跨章節時間線。",
    projectCount: 1,
    updatedAt: "2026-06-10T11:00:00+08:00",
    enabled: false,
  },
];

// 作品首頁（故事 Tab）：work/:projectPath，網址規則見 helpers/storytellerReaderPaths.ts
export function storytellerReaderPath(project: {
  public_id: string;
  slug: string;
}) {
  return readerProjectBasePath(`${project.public_id}-${project.slug}`);
}

// 讀者從自己的列表（書架、書籤總覽）進作品的入口：僅限連結的作品沒有分享 token 進不去，
// 所以走分享連結；其餘走一般的作品網址。章節、討論等子路徑兩種入口底下都一樣。
export function storytellerReaderEntryPath(project: {
  public_id: string;
  slug: string;
  visibility?: string;
  share_token?: string;
}) {
  return project.visibility === "unlisted" && project.share_token
    ? readerShareBasePath(project.share_token)
    : storytellerReaderPath(project);
}

// storytellerSearchResultPath 組出搜尋結果單篇作品的閱讀連結；文字故事與圖像作品共用 story/:id。
export function storytellerSearchResultPath(result: {
  project_public_id: string;
  project_slug: string;
  story_public_id: string;
  cover_image_url?: string;
}) {
  return readerStoryPath(
    readerProjectBasePath(`${result.project_public_id}-${result.project_slug}`),
    result.story_public_id,
  );
}

// 日期格式搬到獨立檔案，讓 SteamLoom Writer 也能 import（那邊不能用 "@/" alias）
export { formatStorytellerDate } from "./storytellerDate";

// 分級標籤沿用搜尋頁的翻譯（web.search.ratings.*）；非元件 helper，用全域 i18next
export function storytellerProjectRatingLabel(
  rating: "general" | "guidance" | "restricted" | undefined,
) {
  return i18n.t(`web.search.ratings.${rating ?? "general"}`);
}

export function storytellerProjectRatingColor(
  rating: "general" | "guidance" | "restricted" | undefined,
) {
  if (rating === "restricted") {
    return "error";
  }
  if (rating === "guidance") {
    return "warning";
  }
  return "success";
}

// 版本來源標籤搬到獨立檔案，讓 SteamLoom Writer 也能 import（那邊不能用 "@/" alias）
export { storytellerVersionSourceLabel } from "./storytellerVersionSource";
