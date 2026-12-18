import i18n from "i18next";
import {
  useEditorLores,
  useEditorStories,
} from "@/pages/storyteller/StorytellerEditorDataContext.ts";
import {
  ASSET_PUBLIC_ID_PATTERN_SOURCE,
  LORE_URI_PREFIX,
  STORY_URI_PREFIX,
} from "./wysiwygCore/whitelist";

// 站內連結的目標：設定或故事，只用到 public_id／title／status
interface LinkTarget {
  public_id: string;
  title: string;
  status: string;
}

// 內文裡某一種站內連結的 id（連結 marker 的 href="steamloom-lore://<id>"／"steamloom-story://<id>"；
// 圖像作品的頁面說明一樣適用）
function linkIdsInContent(content: string, prefix: string): string[] {
  const pattern = new RegExp(`${prefix}(${ASSET_PUBLIC_ID_PATTERN_SOURCE})`, "g");
  return [...new Set([...content.matchAll(pattern)].map((m) => m[1]))];
}

// 某一種連結的問題描述（未公開幾則、已刪除幾個）；kind 決定用設定還是故事的文案。
// targets 是 undefined 代表清單還沒載入（或這個情境拿不到），不檢查，免得把每個連結都誤報成已刪除。
function linkProblems(
  content: string,
  prefix: string,
  targets: LinkTarget[] | undefined,
  kind: "lore" | "story",
): string[] {
  if (!targets) return [];
  const byId = new Map(targets.map((target) => [target.public_id, target]));
  const unpublished: string[] = [];
  let missing = 0;
  for (const id of linkIdsInContent(content, prefix)) {
    const target = byId.get(id);
    if (!target) {
      missing += 1;
    } else if (target.status !== "completed") {
      unpublished.push(target.title);
    }
  }
  // 非元件 helper（在 render 中呼叫），用全域 i18next
  return [
    unpublished.length > 0 &&
      i18n.t(`web.linkCheck.${kind}.unpublished`, {
        count: unpublished.length,
        titles: unpublished
          .map((title) => i18n.t("web.linkCheck.title", { title }))
          .join(i18n.t("web.notification.listSeparator")),
      }),
    missing > 0 && i18n.t(`web.linkCheck.${kind}.missing`, { count: missing }),
  ].filter((problem): problem is string => Boolean(problem));
}

// 公開故事／設定時的提醒：內文連到還沒公開或已刪除的設定／故事時，讀者在那裡只會看到純文字。
// 不擋存檔（作者可能打算之後再公開那個目標），只是提醒；沒問題就回 undefined。
export function publishLinkWarning(
  content: string,
  lores: LinkTarget[] | undefined,
  stories: LinkTarget[] | undefined,
): string | undefined {
  const problems = [
    ...linkProblems(content, LORE_URI_PREFIX, lores, "lore"),
    ...linkProblems(content, STORY_URI_PREFIX, stories, "story"),
  ];
  return problems.length > 0
    ? i18n.t("web.linkCheck.warning", {
        problems: problems.join(i18n.t("web.linkCheck.and")),
      })
    : undefined;
}

// 某一種站內連結在編輯器裡的提示樣式：已公開的照常（次要色點狀底線）、未公開的淡化、已刪除的標紅。
// CSS 只能一個 id 一條規則寫：先把該種連結預設成「已刪除」，再逐一蓋回存在的目標；
// 清單還在載入時不套任何規則，避免整片閃紅。
function linkStatusSx(prefix: string, targets?: LinkTarget[]) {
  if (!targets) return {};
  const selector = (id?: string) =>
    id ? `& .wysiwyg-link[href="${prefix}${id}"]` : `& .wysiwyg-link[href^="${prefix}"]`;
  return {
    [selector()]: { color: "error.main", textDecorationStyle: "wavy" },
    ...Object.fromEntries(
      targets.map((target) => [
        selector(target.public_id),
        target.status === "completed"
          ? { color: "secondary.main", textDecorationStyle: "dotted" }
          : { color: "text.secondary", textDecorationStyle: "dotted", opacity: 0.75 },
      ]),
    ),
  };
}

// 編輯器裡設定連結與故事連結依目標狀態上色，讓作者知道讀者在哪些地方只會看到純文字
export function useLinkStatusSx(projectPublicId?: string) {
  const lores = useEditorLores(projectPublicId);
  const stories = useEditorStories(projectPublicId);
  if (!projectPublicId) return {};
  return {
    ...linkStatusSx(LORE_URI_PREFIX, lores.isSuccess ? lores.data : undefined),
    ...linkStatusSx(STORY_URI_PREFIX, stories.isSuccess ? stories.data : undefined),
  };
}
