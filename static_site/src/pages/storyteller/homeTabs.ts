import { STORYTELLER_AI_ASSISTANT_ENABLED } from "@/data/storyteller.ts";
import { steamloomPath } from "@/helpers/steamloom.ts";
import type { StorytellerWorkspaceRole } from "@/layouts/storytellerWorkspaceRole.tsx";

export type StorytellerHomeTab =
  | "project"
  | "library"
  | "bookmarks"
  | "notifications"
  | "blocks"
  | "agent"
  | "apikey"
  | "usage"
  | "pat"
  | "oauth"
  | "mcp"
  | "activity"
  | "quota"
  | "profile";

export const tabPath: Record<StorytellerHomeTab, string> = {
  project: "projects",
  library: "library",
  bookmarks: "bookmarks",
  notifications: "notifications",
  blocks: "blocks",
  agent: "agent",
  apikey: "api-keys",
  usage: "usage",
  pat: "pat",
  oauth: "oauth",
  mcp: "mcp",
  activity: "activity",
  quota: "quota",
  profile: "profile",
};

export const tabBreadcrumbKey = Object.fromEntries(
  Object.keys(tabPath).map((tab) => [tab, `web.home.tabs.${tab}`]),
) as Record<StorytellerHomeTab, string>;

export interface StorytellerHomeTabGroup {
  labelKey: string;
  tabs: StorytellerHomeTab[];
}

// 側邊欄依角色分組，兩種角色共用同一份 activeTab／tabPath 機制。
//   - 讀者：「閱讀」放書架與書籤總覽；「社群」放通知、對外身分（我的檔案）與封鎖名單。
//   - 創作者：「我的工作台」放創作相關功能；「帳號與安全」多了帳號額度；
//     「開發者」放外部工具連線用的憑證與 MCP 說明（多數寫作者用不到，放最下面）。
// 通知、我的檔案、封鎖名單、活動紀錄兩邊都有，切換角色時會留在原地。
const allHomeTabGroups: Record<
  StorytellerWorkspaceRole,
  StorytellerHomeTabGroup[]
> = {
  reader: [
    { labelKey: "web.home.groups.reading", tabs: ["library", "bookmarks"] },
    { labelKey: "web.home.groups.community", tabs: ["notifications", "profile", "blocks"] },
    { labelKey: "web.home.groups.security", tabs: ["activity"] },
  ],
  creator: [
    { labelKey: "web.home.groups.workspace", tabs: ["project", "agent", "apikey", "usage"] },
    { labelKey: "web.home.groups.community", tabs: ["profile", "notifications", "blocks"] },
    { labelKey: "web.home.groups.security", tabs: ["activity", "quota"] },
    { labelKey: "web.home.groups.developer", tabs: ["pat", "oauth", "mcp"] },
  ],
};

// 各角色進工作台（/my）時的落點
export const roleHomeTab: Record<StorytellerWorkspaceRole, StorytellerHomeTab> = {
  reader: "library",
  creator: "project",
};

// Skill／金鑰管理／用量報表只服務站內 AI 助理，停用時不出現在側欄，網址也轉回創作專案
const aiOnlyTabs: StorytellerHomeTab[] = ["agent", "apikey", "usage"];

export const isStorytellerHomeTabEnabled = (tab: StorytellerHomeTab) =>
  STORYTELLER_AI_ASSISTANT_ENABLED || !aiOnlyTabs.includes(tab);

export const homeTabGroups = (
  role: StorytellerWorkspaceRole,
): StorytellerHomeTabGroup[] =>
  allHomeTabGroups[role].map((group) => ({
    ...group,
    tabs: group.tabs.filter(isStorytellerHomeTabEnabled),
  }));

export const roleHasTab = (
  role: StorytellerWorkspaceRole,
  tab: StorytellerHomeTab,
) => allHomeTabGroups[role].some((group) => group.tabs.includes(tab));

// 從網址判斷目前在工作台的哪個分頁；不在工作台首頁那一組路由（例如專案編輯區
// my/workspace/:id、閱讀頁）回傳 null。/my 本身回傳 null，由 Home 依角色轉到首頁分頁。
// 判斷方式沿用原本 Home.tsx 的寫法：路徑本身就決定分頁，不用等資料載入。
export function storytellerHomeTabFromPath(
  pathname: string,
): StorytellerHomeTab | null {
  const myRoot = steamloomPath("my");
  if (!pathname.startsWith(`${myRoot}/`) || pathname.startsWith(`${myRoot}/workspace/`)) {
    return null;
  }
  if (pathname.includes("/my/notifications")) return "notifications";
  if (pathname.endsWith("/my/blocks")) return "blocks";
  if (pathname.includes("/agent")) return "agent";
  if (pathname.includes("/api-keys")) return "apikey";
  if (pathname.includes("/usage")) return "usage";
  if (pathname.endsWith("/my/pat")) return "pat";
  if (pathname.endsWith("/my/oauth")) return "oauth";
  if (pathname.includes("/mcp")) return "mcp";
  if (pathname.endsWith("/my/activity")) return "activity";
  if (pathname.endsWith("/my/quota")) return "quota";
  if (pathname.endsWith("/my/library")) return "library";
  if (pathname.endsWith("/my/bookmarks")) return "bookmarks";
  if (pathname.includes("/profile")) return "profile";
  return "project";
}
