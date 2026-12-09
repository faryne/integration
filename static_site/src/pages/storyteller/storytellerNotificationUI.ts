import i18n from "i18next";
import {
  storytellerReaderPath,
  storytellerSearchResultPath,
} from "@/data/storyteller.ts";
import { useStorytellerNotificationKinds } from "@/apis/storyteller.ts";
import { apiErrorMessage } from "@/helpers/apiError.ts";
import {
  moderationReasonLabel,
  removedByStaffText,
} from "@/helpers/moderationReasons.ts";
import { steamloomPath } from "@/helpers/steamloom.ts";
import { readerDiscussionsPath } from "@/helpers/storytellerReaderPaths.ts";
import type {
  StorytellerNotification,
  StorytellerNotificationKindDefinition,
  StorytellerNotificationView,
} from "@/types/storytellerNotification.ts";

// 通知列表／popover／內容頁共用的文案與格式化；DB 只存快照，文字一律在這裡組。
// 這裡都是非元件 helper，用全域 i18next（每次 render 呼叫，拿得到目前語系）。
const t = i18n.t.bind(i18n);
const listJoin = (items: string[]) =>
  items.join(t("web.notification.listSeparator"));

const knownViews: StorytellerNotificationView[] = [
  "stories",
  "project",
  "security",
  "generic",
  "follower",
  "favorite",
  "posted",
  "comment",
  "moderation",
  "discussion",
];

// 前端只依「呈現方式」分支，不寫死 kind；註冊表查不到或 view 不認識的一律當 generic
export function notificationView(
  definition?: StorytellerNotificationKindDefinition,
): StorytellerNotificationView {
  const view = definition?.view as StorytellerNotificationView;
  return knownViews.includes(view) ? view : "generic";
}

// 依 kind 查註冊表；整個 session 共用同一份快取
export function useNotificationKindDefinition(kind: string) {
  const { data } = useStorytellerNotificationKinds();
  return data?.find((definition) => definition.kind === kind);
}

// 這則通知的呈現方式；註冊表還沒載入時先當 generic
export const useNotificationView = (n: StorytellerNotification) =>
  notificationView(useNotificationKindDefinition(n.kind));

export interface NotificationHeadline {
  // 粗體顯示的主詞（筆名），可能沒有
  actor?: string;
  text: string;
  sub?: string;
}

const firstStoryLabel = (n: StorytellerNotification) => {
  const first = n.payload.stories?.[0];
  if (!first) return "";
  return first.volume_title
    ? `${first.volume_title}・${first.title}`
    : first.title;
};

export function notificationHeadline(
  n: StorytellerNotification,
  view: StorytellerNotificationView,
): NotificationHeadline {
  const p = n.payload;
  const authors = listJoin(p.authors ?? []);
  switch (view) {
    case "stories": {
      const total = p.story_total ?? p.stories?.length ?? 0;
      return {
        actor: authors,
        text:
          total > 1
            ? t("web.notification.headline.storiesUpdatedMany", {
                project: p.project_name,
                count: total,
              })
            : t("web.notification.headline.storiesUpdated", {
                project: p.project_name,
              }),
        sub:
          total > 1
            ? t("web.notification.headline.startingFrom", {
                label: firstStoryLabel(n),
              })
            : firstStoryLabel(n),
      };
    }
    case "project":
      return {
        actor: authors,
        text: t("web.notification.headline.newProject", {
          project: p.project_name,
        }),
        sub: p.description,
      };
    case "follower":
      return {
        actor: notificationActorName(n),
        text: p.target_pen_name
          ? t("web.notification.headline.followedPenName", {
              name: p.target_pen_name,
            })
          : t("web.notification.headline.followedYou"),
      };
    case "favorite":
      return {
        actor: notificationActorName(n),
        text: t("web.notification.headline.favorited", {
          project: p.project_name,
        }),
        sub:
          (p.authors ?? []).length > 0
            ? t("web.notification.headline.byline", {
                names: listJoin(p.authors!),
              })
            : "",
      };
    case "posted": {
      const count = p.posts?.length ?? 0;
      return {
        actor: notificationActorName(n),
        text:
          count > 1
            ? t("web.notification.headline.postedMany", { count })
            : t("web.notification.headline.posted"),
        sub: p.deleted
          ? deletedText("post", p.delete_reason)
          : (p.posts?.[0]?.excerpt ?? p.body),
      };
    }
    case "comment":
      return {
        actor: notificationActorName(n),
        text:
          n.kind === "post.replied"
            ? t("web.notification.headline.repliedToYou")
            : p.target_pen_name
              ? t("web.notification.headline.commentedPenName", {
                  name: p.target_pen_name,
                })
              : t("web.notification.headline.commented"),
        sub: p.deleted
          ? deletedText("comment", p.delete_reason)
          : t("web.notification.quote", { text: p.comment_excerpt ?? "" }),
      };
    case "discussion":
      return {
        actor: notificationActorName(n),
        text:
          n.kind === "discussion.created"
            ? t("web.notification.headline.discussionCreated", {
                project: p.project_name,
                title: p.discussion_title,
              })
            : n.kind === "discussion.replied"
              ? t("web.notification.headline.repliedToYou")
              : t("web.notification.headline.discussionCommented", {
                  title: p.discussion_title,
                }),
        sub: t("web.notification.quote", { text: p.body ?? "" }),
      };
    case "moderation":
      // 標題是後端寫入的「你的留言已由站方移除」，原因依 slug 在前端對照
      return {
        text: p.title,
        sub: [
          p.label && t("web.notification.quote", { text: p.label }),
          t("web.notification.reason", {
            reason: moderationReasonLabel(p.delete_reason ?? ""),
          }),
        ]
          .filter(Boolean)
          .join(" · "),
      };
    case "security":
      return {
        text: p.title,
        sub: [p.token_prefix && `${p.token_prefix}…`, deviceLabel(n)]
          .filter(Boolean)
          .join(" · "),
      };
    default:
      return { text: p.title, sub: p.body };
  }
}

// 追蹤／收藏通知的追蹤者名稱；身份已刪除時後端不帶 actor
export const notificationActorName = (n: StorytellerNotification) =>
  n.payload.actor?.pen_name ?? t("web.social.deletedUser");

// 通用 link：站內路徑走 router，http(s) 外部網址另開分頁；
// 其他協定（javascript: 等）不顯示按鈕，避免點了直接執行程式碼
export function notificationLink(link?: string) {
  if (!link) return null;
  if (link.startsWith("/") && !link.startsWith("//")) {
    return { href: link, external: false };
  }
  return /^https?:\/\//i.test(link) ? { href: link, external: true } : null;
}

// 只有 web 需要翻譯，MCP／API 是專有名詞
const sourceLabels: Record<string, () => string> = {
  web: () => t("web.notification.source.web"),
  mcp: () => "MCP",
  api: () => "API",
};

export const notificationSourceLabel = (source?: string) =>
  (source && sourceLabels[source]?.()) || source || "—";

// 依序比對，先中的優先（Edge／Chrome 的 UA 都含 Safari，所以 Safari 放最後）
const osPatterns: [string, RegExp][] = [
  ["iPadOS", /iPad/],
  ["iOS", /iPhone/],
  ["Android", /Android/],
  ["Windows", /Windows/],
  ["macOS", /Mac OS X|Macintosh/],
  ["Linux", /Linux/],
];
const browserPatterns: [string, RegExp][] = [
  ["Edge", /Edg\/(\d+)/],
  ["Firefox", /Firefox\/(\d+)/],
  ["Chrome", /Chrome\/(\d+)/],
  ["Safari", /Version\/(\d+).*Safari/],
];

// summarizeUserAgent 只取作業系統與瀏覽器主版號，完整字串留在內容頁的提示裡。
export function summarizeUserAgent(ua?: string) {
  if (!ua) return "";
  const os = osPatterns.find(([, re]) => re.test(ua))?.[0];
  const browser = browserPatterns
    .map(([name, re]) => ua.match(re)?.[1] && `${name} ${ua.match(re)![1]}`)
    .find(Boolean);
  return [os, browser].filter(Boolean).join(" · ") || ua.slice(0, 40);
}

const deviceLabel = (n: StorytellerNotification) =>
  [summarizeUserAgent(n.payload.user_agent), n.payload.ip]
    .filter(Boolean)
    .join(" · ");

const DAY_MS = 24 * 60 * 60 * 1000;
const startOfDay = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const daysAgo = (iso: string) =>
  Math.round((startOfDay(new Date()) - startOfDay(new Date(iso))) / DAY_MS);

// 通知頁的日期分組
export function notificationGroupLabel(iso: string) {
  const days = daysAgo(iso);
  return days <= 0
    ? t("web.notification.groups.today")
    : days <= 7
      ? t("web.notification.groups.week")
      : days <= 30
        ? t("web.notification.groups.month")
        : t("web.notification.groups.earlier");
}

const hhmm = (d: Date) =>
  d.toLocaleTimeString(i18n.resolvedLanguage, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

// 列表上的相對時間：今天只顯示時間，昨天加「昨天」，一個月內顯示天數，更早顯示日期
export function notificationTimeLabel(iso: string) {
  const days = daysAgo(iso);
  const date = new Date(iso);
  if (days <= 0) return hhmm(date);
  if (days === 1)
    return t("web.notification.time.yesterday", { time: hhmm(date) });
  if (days <= 30) return t("web.notification.time.daysAgo", { count: days });
  return date.toLocaleDateString(i18n.resolvedLanguage);
}

export const notificationFullTime = (iso: string) =>
  new Date(iso).toLocaleString(i18n.resolvedLanguage, { hour12: false });

// 剩 14 天內就要被清除時才提醒
export const NOTIFICATION_EXPIRING_WITHIN_DAYS = 14;

export function notificationDaysLeft(n: StorytellerNotification) {
  if (!n.expires_at) return null;
  return Math.max(
    0,
    Math.ceil((new Date(n.expires_at).getTime() - Date.now()) / DAY_MS),
  );
}

export const notificationPath = (publicId?: string) =>
  steamloomPath(publicId ? `my/notifications/${publicId}` : "my/notifications");

// 討論版通知要去的地方：作品的討論分頁，帶 thread 參數讓那一串自動展開
export function notificationDiscussionPath(n: StorytellerNotification) {
  const projectPath = notificationProjectPath(n);
  return projectPath && n.payload.discussion_public_id
    ? `${readerDiscussionsPath(projectPath)}?thread=${encodeURIComponent(n.payload.discussion_public_id)}`
    : null;
}

export function notificationProjectPath(n: StorytellerNotification) {
  const { project_public_id, project_slug } = n.payload;
  return project_public_id
    ? storytellerReaderPath({
        public_id: project_public_id,
        slug: project_slug ?? "",
      })
    : null;
}

export function notificationStoryPath(
  n: StorytellerNotification,
  storyPublicId: string,
) {
  return storytellerSearchResultPath({
    project_public_id: n.payload.project_public_id ?? "",
    project_slug: n.payload.project_slug ?? "",
    story_public_id: storyPublicId,
  });
}

// 實作共用 helpers/apiError.ts；保留這個名字讓既有通知元件不用改 import
export const notificationErrorMessage = apiErrorMessage;

// 已刪除的貼文／留言：本人刪的「（留言已刪除）」，站方移除的整句帶原因（翻譯檔 moderation.removedByStaff.notice.*）
function deletedText(kind: "comment" | "post", reason?: string) {
  if (reason) return removedByStaffText(`notice.${kind}`, reason);
  return kind === "post"
    ? t("web.notification.deleted.post")
    : t("web.notification.deleted.comment");
}
