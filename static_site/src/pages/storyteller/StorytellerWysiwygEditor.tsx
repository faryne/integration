import BookmarkIcon from "@mui/icons-material/Bookmark";
import BookmarkBorderIcon from "@mui/icons-material/BookmarkBorder";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { StorytellerMascotDialog } from "@/components/storyteller/StorytellerMascotDialog.tsx";
import type { Editor } from "@tiptap/core";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import { NodeSelection } from "@tiptap/pm/state";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import {
  type MouseEvent,
  type ReactNode,
  forwardRef,
  useImperativeHandle,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { BG_COLOR_CSS, TEXT_COLOR_CSS } from "./wysiwygCore/colorStyles";
import { CLEAR_FLOATING_ASSET_SX } from "./wysiwygCore/assetImageLayout";
import { STORYTELLER_CODE_BLOCK_SX } from "./wysiwygCore/storytellerCodeBlockView";
import {
  hasAssetImageLayoutTarget,
  type WysiwygCommandContext,
} from "./wysiwygCore/commands";
import {
  buildExportFileName,
  exportContentToMarkdown,
} from "./wysiwygCore/exportMarkdown";
import { renderFootnoteNote } from "./wysiwygCore/footnoteRender";
import {
  clearInlineAssistantAnchor,
  setInlineAssistantAnchor,
} from "./wysiwygCore/inlineAssistantAnchor";
import { markdownToDoc } from "./wysiwygCore/parser";
import { serializeDocToMarkdown } from "./wysiwygCore/serializer";
import { HEADING_TYPOGRAPHY_SX } from "./wysiwygCore/typographySx";
import {
  TYPOGRAPHY_FONT_FAMILIES,
  useStorytellerEditorPreferences,
} from "./useStorytellerTypographyPreferences";
import {
  BG_COLOR_VALUES,
  COMMENT_COLOR_VALUES,
  DEFAULT_COMMENT_COLOR,
  TEXT_COLOR_VALUES,
  loreIdFromHref,
  storyIdFromHref,
  type CommentColorValue,
} from "./wysiwygCore/whitelist";
import { createWysiwygCoreExtensions } from "./wysiwygCore/extensions";
import { StorytellerWysiwygBubbleMenu } from "./StorytellerWysiwygBubbleMenu";
import {
  StorytellerWysiwygContextMenu,
  type ContextMenuPosition,
} from "./StorytellerWysiwygContextMenu";
import { StorytellerWysiwygTableMenu } from "./StorytellerWysiwygTableMenu";
import {
  StorytellerWysiwygToolbar,
  type StorytellerWysiwygFeature,
} from "./StorytellerWysiwygToolbar";
import { StorytellerWritingBookmarkDialog } from "./StorytellerWritingBookmarkDialog";
import type { StorytellerSelectionAgentTrigger } from "./storytellerSelectionAgentTrigger";
import {
  currentParagraphMarkerId,
  currentParagraphText,
} from "./wysiwygCore/currentParagraph";
import {
  StorytellerWysiwygLinkDialog,
  type LinkMode,
} from "@/pages/storyteller/StorytellerWysiwygLinkDialog.tsx";
import {
  CARET_BLOCK_SX,
  StorytellerEditorCaretFocus,
} from "@/pages/storyteller/StorytellerEditorCaretFocus.tsx";
import { CaretFocus } from "@/pages/storyteller/wysiwygCore/caretFocus.ts";
import { useLinkStatusSx } from "@/pages/storyteller/storytellerLinkCheck.ts";
import { usePrimaryShortcut } from "@/helpers/shortcut.ts";
import { StorytellerFindBar } from "@/pages/storyteller/StorytellerFindBar.tsx";
import { getFindState } from "@/pages/storyteller/wysiwygCore/findReplace.ts";
import {
  CommentRefCard,
  type CommentRefCardState,
} from "@/pages/storyteller/commentReference/CommentRefCard.tsx";
import { CommentRefsField } from "@/pages/storyteller/commentReference/CommentRefsField.tsx";
import {
  COMMENT_TOOLTIP_ATTR,
  CommentTooltip,
  type HoveredComment,
} from "@/pages/storyteller/commentReference/CommentTooltip.tsx";
import {
  formatCommentRefs,
  parseCommentRefs,
  type CommentRef,
} from "@/pages/storyteller/wysiwygCore/commentRefs.ts";

interface HoveredFootnote {
  /** 這裡放的是還沒解析的腳注原文（含 **粗體** 等限縮語法），渲染時交給 renderFootnoteNote。 */
  text: string;
  rect: DOMRect;
}

interface HoveredParagraph {
  markerId: string;
  rect: DOMRect;
}

// 已加書籤的段落層級提示，比照註解高亮走 sx、不用行內 mark。
const BOOKMARK_HIGHLIGHT_SX = {
  boxShadow: "inset 3px 0 0 rgba(237, 108, 2, 0.9)",
  backgroundColor: "rgba(237, 108, 2, 0.08)",
} as const;

/** 註解底色的實際色值跟顯示名稱，固定色盤（見 whitelist.ts 的 COMMENT_COLOR_VALUES）。 */
const COMMENT_COLOR_STYLES: Record<
  CommentColorValue,
  { background: string; border: string }
> = {
  yellow: { background: "rgba(255, 214, 0, 0.16)", border: "#ffd600" },
  pink: { background: "rgba(236, 64, 122, 0.14)", border: "#ec407a" },
  blue: { background: "rgba(66, 165, 245, 0.16)", border: "#42a5f5" },
  green: { background: "rgba(102, 187, 106, 0.16)", border: "#66bb6a" },
  purple: { background: "rgba(171, 71, 188, 0.16)", border: "#ab47bc" },
};

// 只在編輯區生效的高亮樣式，刻意不放進 typographySx.ts 共用——
// 註解本來就不該出現在預覽區（故事閱讀頁），兩邊的樣式不應該混在一起。
// 2026-07-09 起註解改成行內 marker（掛在選取範圍的 <span> 上，不再是整個段落），
// 高亮樣式也跟著從「段落左側色條」改成「這段文字本身的底色＋底線」，比照一般文書
// 軟體的螢光筆註解視覺；每種顏色各自一個 class（見 inlineCommentMark.ts 的 renderHTML
// 怎麼決定套用哪個 class），而不是用 inline style，這樣才能繼續透過 sx 主題化、深色模式
// 等既有機制。
// 尋找／取代的符合處（decoration，見 wysiwygCore/findReplace.ts）：目前這個用實色
const FIND_HIGHLIGHT_SX = {
  "& .wysiwyg-find-hit": {
    backgroundColor: "rgba(244, 189, 98, 0.3)",
    borderRadius: "2px",
  },
  "& .wysiwyg-find-hit-current": {
    backgroundColor: "rgb(244, 189, 98)",
    color: "#1a1300",
  },
} as const;

const COMMENT_HIGHLIGHT_SX = {
  ...Object.fromEntries(
    COMMENT_COLOR_VALUES.map((color) => [
      `& .wysiwyg-comment-color-${color}`,
      {
        backgroundColor: COMMENT_COLOR_STYLES[color].background,
        borderBottom: `2px solid ${COMMENT_COLOR_STYLES[color].border}`,
      },
    ]),
  ),
  // 用游標樣式提示「這裡可以右鍵開編輯工具」，不用另外疊一個 tooltip——
  // hover 時已經會跳出註解內容的 tooltip 了，再加一個提示視窗只會更亂。
  "& .wysiwyg-has-comment": {
    cursor: "context-menu",
  },
} as const;

// 文字前景色／背景色的 class → 樣式對照（editor 端）。跟閱讀頁共用同一份色碼對照表
// （colorStyles.ts），只是編輯區走 class、閱讀頁走 inline style。這個跟註解高亮不同，
// 顏色是讀者也看得到的內容樣式，所以編輯區跟閱讀頁應該長得一樣。
const INLINE_COLOR_SX = {
  ...Object.fromEntries(
    TEXT_COLOR_VALUES.map((color) => [
      `& .wysiwyg-textcolor-${color}`,
      { color: TEXT_COLOR_CSS[color] },
    ]),
  ),
  ...Object.fromEntries(
    BG_COLOR_VALUES.map((color) => [
      `& .wysiwyg-bgcolor-${color}`,
      { backgroundColor: BG_COLOR_CSS[color] },
    ]),
  ),
  // 連結：跟顏色一樣「編輯區＝閱讀頁」，不是像註解那種編輯限定的樣式。
  "& .wysiwyg-link": {
    color: "primary.main",
    textDecoration: "underline",
    cursor: "pointer",
  },
  // 設定／故事連結：點狀底線＋次要色，跟一般外部連結區分開來
  '& .wysiwyg-link[href^="steamloom-lore://"], & .wysiwyg-link[href^="steamloom-story://"]': {
    color: "secondary.main",
    textDecorationStyle: "dotted",
  },
} as const;

// 腳注是編輯區限定的提示樣式（跟註解一樣，閱讀頁才是真正的上標編號+尾端清單，
// 見 footnoteRender.tsx／StorytellerWysiwygMarkdown.tsx），用點狀底線跟連結的
// 實線底線區分開來，避免使用者誤以為腳注也是可以點擊跳轉的連結。
const FOOTNOTE_HIGHLIGHT_SX = {
  "& .wysiwyg-has-footnote": {
    textDecorationLine: "underline",
    textDecorationStyle: "dotted",
    cursor: "help",
  },
} as const;

const EMPTY_BOOKMARK_IDS: ReadonlySet<string> = new Set();

const PLACEHOLDER_SX = {
  "& .wysiwyg-empty-paragraph::before": {
    content: "attr(data-placeholder)",
    float: "left",
    height: 0,
    color: "text.disabled",
    pointerEvents: "none",
    userSelect: "none",
  },
} as const;

// embedded 寫作頁的底部 command bar 必須一進頁面就看得到，所以高度不能只用單一
// calc(100vh - n)。這組 clamp 讓 1920x1200 不會過高、1920x1080 保留完整底列，
// 800x600 也會縮成可操作的短稿面，由正文區自己捲動承接長內容。
const BOTTOM_TOOLBAR_EDITOR_HEIGHT = {
  xs: "clamp(260px, calc(100dvh - 300px), 420px)",
  sm: "clamp(280px, calc(100dvh - 320px), 560px)",
  md: "clamp(320px, calc(100dvh - 360px), 680px)",
  lg: "clamp(360px, calc(100dvh - 340px), 760px)",
} as const;

function createSlashCommandContextStore() {
  let current: WysiwygCommandContext | null = null;
  return {
    get: () => current,
    set: (next: WysiwygCommandContext) => {
      current = next;
    },
  };
}

// 引用/清單（blockKind）2026-07-10 加入：編輯區的段落 schema 是扁平的（每個段落都是
// 獨立的 <p> node，沒有真的 <blockquote>/<ul>/<ol> 巢狀，見 markerParagraph.ts 的說明），
// 所以「連續同 blockKind 的段落看起來像一個整體」純粹是 CSS 錯覺：相鄰同 data-block-kind
// 的段落靠一致的縮排/裝飾字元營造出視覺分組，不是真的 DOM 巢狀（閱讀頁 StorytellerWysiwygMarkdown.tsx
// 才是真的巢狀渲染，見那邊的分組邏輯）。有序清單的編號用 CSS counter 自動算，不用 JS
// 手動追蹤——每個 [data-block-kind="number"] 段落遞增 counter，只有在「前一個相鄰兄弟
// 不是 number」（進入一組新的清單）或「本身是第一個子元素」時才重置成 0。
const BLOCK_KIND_SX = {
  "& [data-block-kind='quote']": {
    borderLeft: "4px solid",
    borderColor: "divider",
    paddingLeft: "12px",
    fontStyle: "italic",
    color: "text.secondary",
  },
  // 編輯區的段落是扁平陣列，沒有真的 <blockquote> 容器包住相鄰引用行（跟閱讀頁
  // StorytellerWysiwygMarkdown.tsx 的 BLOCK_GROUP_SX 不一樣，那邊是真的巢狀渲染，
  // 見上面的檔案說明）。HEADING_TYPOGRAPHY_SX 給每個 <p> 都加了 0.5em 的
  // margin-bottom，相鄰引用行之間會被這個 margin 撐出間隙，讓左側邊框斷成一截一截，
  // 而不是一條連續的引用線。用 negative margin-top + 等量 padding-top 把下一行的
  // 邊框「拉」上去補滿間隙，文字位置不受影響（padding 抵銷 margin），只是視覺上讓
  // 連續引用行的邊框看起來連在一起。
  "& [data-block-kind='quote'] + [data-block-kind='quote']": {
    marginTop: "-0.5em",
    paddingTop: "0.5em",
  },
  "& [data-block-kind='bullet'], & [data-block-kind='number']": {
    position: "relative",
    paddingLeft: "24px",
  },
  "& [data-block-kind='bullet']::before": {
    content: '"•"',
    position: "absolute",
    left: "8px",
  },
  "& [data-block-kind='number']": {
    counterIncrement: "storyteller-ordered-list",
  },
  "& [data-block-kind='number']::before": {
    content: 'counter(storyteller-ordered-list) ". "',
    position: "absolute",
    left: 0,
  },
  "& :not([data-block-kind='number']) + [data-block-kind='number']": {
    counterReset: "storyteller-ordered-list",
  },
  "& [data-block-kind='number']:first-child": {
    counterReset: "storyteller-ordered-list",
  },
  // 分隔線本身不接受行內內容（見 markerParagraph.ts 的 insertHorizontalRule 說明），這裡
  // 只是防禦性地把文字視覺隱藏（萬一有舊資料或極端操作讓文字混進這個段落），真正畫出來
  // 的線是 border-top，不是靠段落的文字內容。
  "& [data-block-kind='hr']": {
    minHeight: "1em",
    margin: "0.5em 0",
    borderTop: "1px solid",
    borderColor: "divider",
    fontSize: 0,
    lineHeight: 0,
  },
  // 表格列在編輯區就是一般文字段落，`|` 是使用者自己打出來的字面字元（見 whitelist.ts 的
  // BLOCK_KIND_TABLE_ROW_PREFIX 說明，編輯區故意不做真的表格網格），這裡只用底色/等寬字體
  // 給一個「這是表格列」的視覺提示，不是真的欄位邊界。
  "& [data-block-kind='table-row']": {
    fontFamily: "monospace",
    backgroundColor: "action.hover",
    borderRadius: "4px",
    padding: "2px 6px",
  },
  // 真表格（Phase 5）：storytellerTable/tableRow/tableCell render 成真正的
  // <table><tr><td>（見 wysiwygCore/storytellerTable.ts），但原本沒有任何邊框樣式，
  // 使用者插入表格後完全看不出表格範圍在哪。跟閱讀頁 StorytellerWysiwygMarkdown.tsx
  // 的 BLOCK_GROUP_SX 用同一套邊框樣式，讓編輯區跟閱讀頁視覺一致。
  //
  // 已知 Bug 記錄第 19 項／Phase G 項目 7：table 外面現在包了一層
  // .storyteller-table-wrapper（見 storytellerTable.ts 的 addNodeView），用來放
  // 「選取整張表格」的 grip handle。原本 table 自己的 margin 搬到 wrapper 上
  // （wrapper 才是現在的最外層區塊），table 本身的 margin 歸零避免疊加。
  "& .storyteller-table-wrapper": {
    position: "relative",
    margin: "0.5em 0",
  },
  "& .storyteller-table-grip": {
    position: "absolute",
    top: -12,
    left: -12,
    width: 22,
    height: 22,
    padding: 0,
    lineHeight: 0,
    border: "1px solid",
    borderColor: "divider",
    borderRadius: "6px",
    bgcolor: "background.paper",
    cursor: "pointer",
    // 平常隱藏，hover 表格或選到表格時才出現——跟圖片節點常駐顯示的設定/刪除
    // 按鈕不同，表格這裡希望預設乾淨，不要每張表格都掛一顆按鈕。
    opacity: 0,
    transition: "opacity 0.15s ease, border-color 0.15s ease",
    zIndex: 1,
    "&:hover": { borderColor: "primary.main" },
  },
  "& .storyteller-table-wrapper:hover .storyteller-table-grip": {
    opacity: 1,
  },
  // ProseMirror 選到節點時，class 會直接加在 NodeView 回傳的 dom（也就是這個
  // wrapper）上——跟圖片節點的選取樣式用同一組 selection token，形成一致的
  // 「選到了」視覺語言，不用另外發明一套顏色。
  "& .storyteller-table-wrapper.ProseMirror-selectednode": {
    outline: "3px solid var(--storyteller-selection, #e6bd76)",
    outlineOffset: 3,
    borderRadius: "6px",
  },
  "& .storyteller-table-wrapper.ProseMirror-selectednode .storyteller-table-grip":
    {
      opacity: 1,
      borderColor: "var(--storyteller-selection, #e6bd76)",
    },
  "& table": {
    margin: 0,
    borderCollapse: "collapse",
    width: "100%",
    // Phase 8.1.4 階段一：原本沒設定 table-layout，瀏覽器預設用 auto，會即時依
    // 每個 cell 目前實際內容寬度重新計算欄寬——中文組字過程中每個候選字階段的
    // 寬度都不同，欄寬就跟著抖動（已知 Bug 記錄第 6 項）。改成 fixed 後，欄寬只
    // 在沒有任何欄寬資訊時才由瀏覽器依「第一列」cell 數平均分配一次，之後內容
    // 增減只在同一個欄寬內 wrap，不會再重新計算整欄寬度。這是穩定/防抖動用的
    // 最小改動，還沒做到使用者可以手動調欄寬（那是階段二，見 Phase 8.1.4）。
    tableLayout: "fixed",
  },
  "& td": {
    border: "1px solid",
    borderColor: "divider",
    padding: "6px 10px",
    minWidth: "2em",
    verticalAlign: "top",
    // table-layout:fixed 之後，cell 寬度不會再依內容撐開，長字串/長網址需要明講
    // 才會正確換行，不然會撐破欄寬。
    wordBreak: "break-word",
  },
  // Phase E：`@tiptap/pm/tables` 的 `tableEditing()` 在使用者用 Shift+方向鍵／
  // 拖曳跨 cell 選取多個儲存格時，會自動幫選到的 `<td>` 加上 `.selectedCell`
  // class（跟 decoration 機制本身沒問題，用 `document.querySelectorAll` 驗證過
  // class 確實會出現）——但這個 class 全站完全沒有對應的 CSS，選取範圍在畫面上
  // 一片空白，使用者完全看不出來選了哪些 cell，多選狀態下按 Backspace／套格式
  // 因此無法預期會發生什麼事。跟圖片/表格的 NodeSelection 用同一組 selection
  // token，統一「選到了」的視覺語言。
  "& td.selectedCell": {
    position: "relative",
    "&::after": {
      content: '""',
      position: "absolute",
      inset: 0,
      backgroundColor: "var(--storyteller-selection, #e6bd76)",
      opacity: 0.25,
      pointerEvents: "none",
    },
  },
} as const;

/** 觸控裝置（手指是主要輸入方式）的長按本身就會觸發原生 contextmenu 事件——這是
 * 使用者長按開始選字的手勢，不是想叫出選單。真機實測（Phase 9.4）發現我們的
 * `handleEditorContextMenu` 不分裝置一律搶下這個事件、還會把選取範圍收合成單點，
 * 導致長按選字整個失敗。用 `pointer: coarse` 判斷主要輸入是不是觸控（跟滑鼠精準
 * 指標的裝置分開），不是用螢幕寬度斷點——寬度斷點測的是「螢幕多寬」，這裡真正要
 * 分辨的是「使用者用什麼方式操作」，桌面瀏覽器把視窗縮到很窄仍然是滑鼠右鍵。 */
function isTouchPrimaryDevice(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches
  );
}

function bookmarkPreviewFromMarkerElement(element: Element | null): string {
  const code = element?.querySelector(".storyteller-code-block-content");
  return (code?.textContent ?? element?.textContent ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

export interface StorytellerWysiwygEditorProps {
  value: string;
  onChange: (markdown: string) => void;
  /** 塞在文件層級 action 區的額外操作（例如 AI Agent／編輯歷史切換按鈕），不提供就不顯示。 */
  toolbarExtra?: ReactNode;
  /** embedded 寫作頁把文件工具列放進底部狀態列，避免右側浮動 dock 蓋住上方按鈕。 */
  toolbarPlacement?: "top" | "bottom";
  /** 底部列左側的狀態內容，例如字數、更新時間、自動存檔狀態。 */
  bottomStatusContent?: ReactNode;
  /** 底部列最右側的主要操作，例如存檔按鈕。 */
  bottomActionContent?: ReactNode;
  /** embedded 工作台已經提供可用高度時，編輯器就填滿父層，不再自己猜 viewport magic number。 */
  fitParentHeight?: boolean;
  /** 資產 node 用來查詢同專案 preview URL；不提供時只會顯示 asset id 佔位。 */
  projectPublicId?: string;
  /**
   * 匯出檔名的基底（通常是故事/設定集標題，編輯器自己不知道標題，由頁面層提供）。
   * 有提供才會在文件層級 action 區顯示「匯出 markdown」按鈕；實際檔名是
   * `[標題]_[timestamp].md`（見 buildExportFileName），timestamp 在按下當下才產生。
   * 匯出內容是把自訂白名單語法轉成標準 markdown（見 exportMarkdown.ts 的轉換規則），
   * 不是原始 content——原始格式含內部 marker 語法，不該外洩。
   */
  exportBaseName?: string;
  /**
   * 白名單：只列出的功能才會啟用，不提供（undefined）就全部啟用——維持既有頁面
   * （StoryEditor／LoreEditor）行為不變。目前支援腳注／註解／資產圖片開關，其餘編輯器
   * 功能不受影響。
   */
  enabledFeatures?: StorytellerWysiwygFeature[];
  /**
   * 觸發頁面層開啟資產選擇 Dialog（Phase 2：插入資產 command 化）。asset picker 本身
   * 是頁面層的 state（StoryEditor／LoreEditor 各自的 `assetPickerOpen`），這個元件
   * 不持有、也不查 API，只在 slash／右鍵選單的「插入圖片」command 被觸發時呼叫這個
   * callback，選好之後頁面層照舊呼叫 `ref.current.insertAsset(...)`。沒提供這個 prop
   * 就代表沒有插入圖片的入口（跟 footnote/comment 的 isFeatureEnabled 開關是分開的
   * 兩件事：`enabledFeatures` 控制「要不要開放這個功能」，這個 prop 控制「有沒有實際
   * 可用的插入管道」）。
   */
  onRequestInsertAsset?: () => void;
  /** 已存檔的故事/設定集才有 targetPublicId 可以呼叫 AI skill；未存檔時右鍵選單不顯示 AI 項目。 */
  hasSavedTarget?: boolean;
  onSelectionAgentTrigger?: (trigger: StorytellerSelectionAgentTrigger) => void;
  /** AI 工作區以 decoration 掛在指定段落後方，不會寫進正文內容。 */
  inlineAssistant?: ReactNode;
  inlineAssistantOpen?: boolean;
  inlineAssistantAnchorMarkerId?: string | null;
  /** 目前這篇已加書籤的段落 markerId，用來畫段落層級提示。 */
  bookmarkedMarkerIds?: ReadonlySet<string>;
  /** 已加書籤段落目前的筆記內容，點擊既有書籤要用來預先帶入編輯框。 */
  bookmarkNotesByMarkerId?: ReadonlyMap<string, string>;
  canBookmark?: boolean;
  onAddBookmark?: (markerId: string, note: string) => void;
  onSaveBookmarkNote?: (markerId: string, note: string) => void;
  onRemoveBookmark?: (markerId: string) => void;
  onEditorReady?: (editor: Editor | null) => void;
  /** 每篇文件唯一的 key（例如 `story:<public_id>`），給了才記住游標位置、下次打開捲回去。 */
  caretMemoryKey?: string;
}

export interface StorytellerWysiwygEditorHandle {
  insertAsset: (asset: {
    publicId: string;
    src?: string;
    alt?: string;
    projectPublicId?: string;
  }) => boolean;
  requestDocumentAI: () => boolean;
}

/**
 * 故事/設定集內容的所見即所得編輯器，對外是單純的 { value, onChange } 字串介面
 * （跟原本的 TextField 相容），內部負責 markdown 字串跟 Tiptap doc 的雙向轉換。
 *
 * value 變更但不是這個元件自己 onChange 出去的（例如 AI agent 把結果附加進 content），
 * 需要重新 setContent 讓編輯器同步；反過來，這個元件自己 onUpdate 觸發的 onChange
 * 不能再讓下面的 effect 重新 setContent 一次，不然每打一個字游標就會被重置。
 * lastEmittedRef 就是用來分辨這兩種情況。
 */
export const StorytellerWysiwygEditor = forwardRef<
  StorytellerWysiwygEditorHandle,
  StorytellerWysiwygEditorProps
>(function StorytellerWysiwygEditor(
  {
    value,
    onChange,
    toolbarExtra,
    toolbarPlacement = "top",
    bottomStatusContent,
    bottomActionContent,
    fitParentHeight = false,
    projectPublicId,
    exportBaseName,
    enabledFeatures,
    onRequestInsertAsset,
    hasSavedTarget = false,
    onSelectionAgentTrigger,
    inlineAssistant,
    inlineAssistantOpen = false,
    inlineAssistantAnchorMarkerId,
    bookmarkedMarkerIds,
    bookmarkNotesByMarkerId,
    canBookmark = false,
    onAddBookmark,
    onSaveBookmarkNote,
    onRemoveBookmark,
    onEditorReady,
    caretMemoryKey,
  },
  ref,
) {
  const { t } = useTranslation();
  const isFeatureEnabled = (feature: "footnote" | "comment" | "asset") =>
    enabledFeatures === undefined || enabledFeatures.includes(feature);
  const assetEnabled = isFeatureEnabled("asset");
  const lastEmittedRef = useRef(value);
  // 正文捲動容器：捲軸游標標記、回到輸入位置要用
  const scrollRef = useRef<HTMLDivElement>(null);
  // 工具列「文字設定」的偏好（本機 localStorage），只套在下方正文容器
  const { preferences: typography } = useStorytellerEditorPreferences();

  const [commentDialogOpen, setCommentDialogOpen] = useState(false);
  const [commentDraft, setCommentDraft] = useState("");
  const [pendingSnippet, setPendingSnippet] = useState("");
  const [pendingHadExistingComment, setPendingHadExistingComment] =
    useState(false);
  const [pendingCommentColor, setPendingCommentColor] =
    useState<CommentColorValue>(DEFAULT_COMMENT_COLOR);
  const [pendingCommentRefs, setPendingCommentRefs] = useState<CommentRef[]>(
    [],
  );
  const [hoveredComment, setHoveredComment] = useState<HoveredComment | null>(
    null,
  );
  // 參照卡（註解參照或設定連結）；key 每次開啟遞增，讓卡片重新初始化
  const [refCard, setRefCard] = useState<
    (CommentRefCardState & { key: number }) | null
  >(null);
  const openRefCard = (refs: CommentRef[], active: number) =>
    setRefCard((current) => ({ refs, active, key: (current?.key ?? 0) + 1 }));
  const [contextMenuPosition, setContextMenuPosition] =
    useState<ContextMenuPosition | null>(null);
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  // 設定／故事連結依目標狀態上色：已刪除標紅、未公開淡化，讓作者知道讀者在那裡只會看到純文字
  const linkStatusSx = useLinkStatusSx(projectPublicId);
  // 開啟對話框當下游標所在連結的 href／target（預填用）；key 每次開啟都遞增，讓對話框重新初始化
  const [linkDialogInitial, setLinkDialogInitial] = useState<{
    key: number;
    href?: string;
    target?: string;
    mode?: LinkMode;
  }>({ key: 0 });
  const [footnoteDialogOpen, setFootnoteDialogOpen] = useState(false);
  const [footnoteDraft, setFootnoteDraft] = useState("");
  const [pendingHadExistingFootnote, setPendingHadExistingFootnote] =
    useState(false);
  const [hoveredFootnote, setHoveredFootnote] =
    useState<HoveredFootnote | null>(null);
  const [hoveredParagraph, setHoveredParagraph] =
    useState<HoveredParagraph | null>(null);
  // 書籤 gutter icon 是 position:fixed，跟段落本身不是同一個 DOM 子樹，兩者之間
  // 一定有一段滑鼠必須跨越的空隙（icon 畫在段落左邊 36px 外）。滑鼠離開段落、
  // 還沒真的移到 icon 上之前那段空隙沒有任何元素接手 mouseover，會被
  // handleEditorMouseOut 判定成「真的離開了」而立刻收掉 icon，使用者永遠點不到。
  // 改成離開時先延遲收掉，滑鼠真的進到 icon（或段落）上就取消延遲；只有真的移到
  // 兩者都沾不到的地方才會在期限到時收掉。
  const hoveredParagraphHideTimeoutRef = useRef<number | null>(null);
  const cancelHoveredParagraphHide = () => {
    if (hoveredParagraphHideTimeoutRef.current !== null) {
      window.clearTimeout(hoveredParagraphHideTimeoutRef.current);
      hoveredParagraphHideTimeoutRef.current = null;
    }
  };
  const [bookmarkDialogOpen, setBookmarkDialogOpen] = useState(false);
  const [bookmarkDialogMode, setBookmarkDialogMode] = useState<
    "create" | "edit"
  >("create");
  const [bookmarkNoteDraft, setBookmarkNoteDraft] = useState("");
  const [pendingBookmarkMarkerId, setPendingBookmarkMarkerId] = useState<
    string | null
  >(null);
  const [pendingBookmarkSnippet, setPendingBookmarkSnippet] = useState("");
  const [pendingRemoveMarkerId, setPendingRemoveMarkerId] = useState<
    string | null
  >(null);
  const bookmarkedIds = bookmarkedMarkerIds ?? EMPTY_BOOKMARK_IDS;
  const hasInlineAssistant = Boolean(inlineAssistant);
  const [inlineAssistantHost, setInlineAssistantHost] =
    useState<HTMLElement | null>(null);
  const isComposingRef = useRef(false);
  const latestValueRef = useRef(value);
  // Slash command extension 在 editor 建立時只吃一次 options；這個穩定 store 讓 extension
  // 之後仍能拿到最新 command context。
  const slashCommandContextStore = useMemo(
    () => createSlashCommandContextStore(),
    [],
  );

  useEffect(() => {
    latestValueRef.current = value;
  }, [value]);

  const editor = useEditor({
    extensions: [
      ...createWysiwygCoreExtensions({
        placeholder: t("writer:editor.placeholder"),
        slashCommand: {
          getCommandContext: slashCommandContextStore.get,
        },
      }),
      CaretFocus,
    ],
    content: markdownToDoc(value, projectPublicId, assetEnabled),
    immediatelyRender: false,
    editorProps: {
      attributes: {
        style: "min-height: 320px; outline: none;",
      },
      // 白名單規則：不接受任何 HTML 內容。無論剪貼簿裡帶了什麼樣式，
      // 一律只取 text/plain 內容當純文字插入，貼上後格式跑掉是可接受的結果。
      // 貼上的文字可能帶有換行（例如從其他網站複製多行內容），每個換行都要變成真正的
      // 段落分割（配新 markerId），不能讓 \n 原封不動塞進單一段落的文字內容裡——那樣
      // 會跟「一個 \n＝一個段落」的序列化假設對不上，存檔後段落 marker 會露出來變成
      // 可見文字（見 DevelopDocuments/storyteller/所見即所得編輯器_issue.md）。
      handlePaste: (view, event) => {
        const text = event.clipboardData?.getData("text/plain") ?? "";
        if (text === "") return false;
        event.preventDefault();
        if (
          view.state.selection.$from.parent.type.name === "storytellerCodeBlock"
        ) {
          view.dispatch(view.state.tr.insertText(text));
          return true;
        }
        // 標成 paste 事件，TipTap 的 paste rule（`**粗體**` 等行內格式）才會套用在這次插入的文字上
        text.split(/\r\n|\r|\n/).forEach((line, index) => {
          if (index > 0) editor?.commands.splitParagraphFresh();
          if (line !== "")
            view.dispatch(
              view.state.tr.insertText(line).setMeta("uiEvent", "paste"),
            );
        });
        return true;
      },
    },
    onUpdate: ({ editor: updatedEditor }) => {
      const next = serializeDocToMarkdown(updatedEditor.getJSON());
      lastEmittedRef.current = next;
      onChange(next);
    },
    onCreate: ({ editor: createdEditor }) => {
      const next = serializeDocToMarkdown(createdEditor.getJSON());
      lastEmittedRef.current = next;
      onChange(next);
    },
  });

  // 注音／拼音等 IME 選字期間，瀏覽器會用 compositionstart～compositionend 包住整段合成
  // 輸入；這段期間如果外部同步呼叫 editor.commands.setContent 整份換掉 ProseMirror 文件，
  // 會打斷合成中的 DOM 節點，導致游標跳到文件最後，或是把還沒選字的注音符號原樣提交
  // 成文字。IME 合成中先記下來延後處理，等 compositionend 再用當下最新的 value 補做一次
  // 同步（而不是用合成開始當下快照的舊值，避免蓋掉使用者剛選好的字）。
  useEffect(() => {
    if (!editor) return;
    const dom = editor.view.dom;
    const syncFromLatestValue = () => {
      if (latestValueRef.current === lastEmittedRef.current) return;
      lastEmittedRef.current = latestValueRef.current;
      editor.commands.setContent(
        markdownToDoc(latestValueRef.current, projectPublicId, assetEnabled),
      );
    };
    const handleCompositionStart = () => {
      isComposingRef.current = true;
    };
    const handleCompositionEnd = () => {
      isComposingRef.current = false;
      syncFromLatestValue();
    };
    dom.addEventListener("compositionstart", handleCompositionStart);
    dom.addEventListener("compositionend", handleCompositionEnd);
    return () => {
      dom.removeEventListener("compositionstart", handleCompositionStart);
      dom.removeEventListener("compositionend", handleCompositionEnd);
    };
  }, [editor, projectPublicId, assetEnabled]);

  useEffect(() => {
    if (!editor) return;
    if (value === lastEmittedRef.current) return;
    if (isComposingRef.current) return;
    lastEmittedRef.current = value;
    editor.commands.setContent(
      markdownToDoc(value, projectPublicId, assetEnabled),
    );
  }, [value, projectPublicId, assetEnabled, editor]);

  useEffect(() => cancelHoveredParagraphHide, []);

  useEffect(() => {
    if (!editor) {
      onEditorReady?.(null);
      return;
    }
    onEditorReady?.(editor);
    return () => onEditorReady?.(null);
  }, [editor, onEditorReady]);

  useLayoutEffect(() => {
    if (!editor) return;
    if (!inlineAssistantOpen || !hasInlineAssistant) {
      clearInlineAssistantAnchor(editor);
      setInlineAssistantHost(null);
      return;
    }

    setInlineAssistantAnchor(editor, inlineAssistantAnchorMarkerId);
    const resolveHost = () =>
      editor.view.dom.querySelector<HTMLElement>(
        '[data-storyteller-ai-inline-anchor="true"]',
      );
    setInlineAssistantHost(resolveHost());
    const frame = window.requestAnimationFrame(() => {
      const host = resolveHost();
      setInlineAssistantHost(host);
      window.requestAnimationFrame(() =>
        host?.scrollIntoView({ behavior: "smooth", block: "nearest" }),
      );
    });
    return () => window.cancelAnimationFrame(frame);
  }, [
    editor,
    inlineAssistantAnchorMarkerId,
    inlineAssistantOpen,
    hasInlineAssistant,
  ]);

  useImperativeHandle(
    ref,
    () => ({
      insertAsset: (asset) => {
        if (!editor || !assetEnabled || !asset.publicId) return false;
        return editor
          .chain()
          .focus()
          .insertContent([
            {
              type: "paragraph",
              attrs: { markerId: "", headingLevel: 0, blockKind: "none" },
              content: [
                {
                  type: "assetImage",
                  attrs: {
                    publicId: asset.publicId,
                    src: asset.src ?? "",
                    alt: asset.alt ?? "",
                    projectPublicId:
                      asset.projectPublicId ?? projectPublicId ?? "",
                  },
                },
              ],
            },
          ])
          .run();
      },
      requestDocumentAI: () => {
        if (!editor || !hasSavedTarget || !onSelectionAgentTrigger) {
          return false;
        }
        onSelectionAgentTrigger({
          mode: "custom_selection",
          selectedText: "",
          instruction: "",
          scope: "document",
          markerId: currentParagraphMarkerId(editor) ?? undefined,
        });
        return true;
      },
    }),
    [
      assetEnabled,
      editor,
      hasSavedTarget,
      onSelectionAgentTrigger,
      projectPublicId,
    ],
  );

  const editorState = useEditorState({
    editor,
    selector: (ctx) => {
      if (!ctx.editor) {
        return {
          hasComment: false,
          hasSelection: false,
          isCurrentParagraphEmpty: true,
          hasLink: false,
          hasFootnote: false,
          hasAssetImage: false,
          currentMarkerId: null as string | null,
        };
      }
      return {
        hasComment: ctx.editor.isActive("comment"),
        hasSelection: !ctx.editor.state.selection.empty,
        currentMarkerId: currentParagraphMarkerId(ctx.editor),
        // 空白段落／非空段落是 Phase 2 右鍵選單分情境的判斷依據。故意不用
        // textContent.trim() === ""（那個算法只看文字，asset image 是沒有文字的
        // inline atom node，只用 textContent 判斷會把「只有一張圖片的段落」誤判成
        // 空白段落，導致對著既有圖片右鍵還跳出「插入圖片」選項）。改用 content.size
        // === 0，這是 ProseMirror 對「這個節點底下完全沒有子節點」的定義，atom node
        // 即使沒有文字也會貢獻自己的 nodeSize，size 就不會是 0。
        isCurrentParagraphEmpty:
          ctx.editor.state.selection.$from.parent.content.size === 0,
        hasLink: ctx.editor.isActive("link"),
        hasFootnote: ctx.editor.isActive("footnote"),
        hasAssetImage: hasAssetImageLayoutTarget(ctx.editor),
      };
    },
  });

  const bookmarkHighlightSx = useMemo(
    () =>
      Object.fromEntries(
        [...bookmarkedIds].map((id) => [
          `& [data-marker-id="${id}"]`,
          BOOKMARK_HIGHLIGHT_SX,
        ]),
      ),
    [bookmarkedIds],
  );

  // 尋找／取代浮動列；key 每次開啟遞增，有選取文字時帶進搜尋框，沒有就沿用目前的查詢
  const [findBar, setFindBar] = useState<{ key: number; query: string } | null>(
    null,
  );
  const openFindReplace = () => {
    if (!editor) return;
    const { from, to, empty } = editor.state.selection;
    const selected = empty ? "" : editor.state.doc.textBetween(from, to, " ");
    const query =
      selected && selected.length <= 100
        ? selected
        : getFindState(editor).query;
    setFindBar((current) => ({ key: (current?.key ?? 0) + 1, query }));
  };
  // 編輯頁裡 ⌘F／Ctrl+F 開自己的尋找（Writer 的 webview 沒有原生尋找；網站等於取代瀏覽器的頁面尋找）
  usePrimaryShortcut("f", openFindReplace);

  if (!editor || !editorState) {
    return null;
  }

  // 跟連結/腳注一樣：游標落在既有註解中間時，getAttributes 就能讀到目前生效的
  // comment/commentColor，帶出來預填，讓「編輯註解」跟「加註解」共用同一個 Dialog。
  // 註解改成行內 marker 之後，snippet 直接取「目前實際選取的文字」——比舊版「段落開頭
  // 24 字」更準確，因為現在真的是針對這段選取範圍加註解，不是針對整個段落。
  const handleOpenCommentDialog = () => {
    const attrs = editor.getAttributes("comment");
    const existingComment = attrs.comment as string | undefined;
    const existingColor = attrs.commentColor as CommentColorValue | undefined;
    const existingRefs = parseCommentRefs(
      attrs.commentRefs as string | undefined,
    );
    const { from, to } = editor.state.selection;
    // 只有參照、沒有文字的註解也算既有註解
    setPendingHadExistingComment(
      Boolean(existingComment) || existingRefs.length > 0,
    );
    setPendingSnippet(editor.state.doc.textBetween(from, to, " ").slice(0, 24));
    setCommentDraft(existingComment ?? "");
    setPendingCommentColor(existingColor ?? DEFAULT_COMMENT_COLOR);
    setPendingCommentRefs(existingRefs);
    setCommentDialogOpen(true);
  };
  // 有參照時註解文字可以留空
  const canConfirmComment =
    commentDraft.trim() !== "" || pendingCommentRefs.length > 0;

  // extendMarkRange 原因同連結/腳注：避免游標只是落在註解中間（沒有主動選取整段文字）時，
  // setComment 只套用到空選取範圍，等於沒改到既有註解。
  const handleConfirmComment = () => {
    if (!canConfirmComment) return;
    editor
      .chain()
      .focus()
      .extendMarkRange("comment")
      .setComment({
        comment: commentDraft.trim(),
        commentColor: pendingCommentColor,
        commentRefs: formatCommentRefs(pendingCommentRefs),
      })
      .run();
    setCommentDialogOpen(false);
  };

  const handleRemoveComment = () => {
    editor.chain().focus().extendMarkRange("comment").unsetComment().run();
    setCommentDialogOpen(false);
  };

  const isCurrentParagraphBookmarked = Boolean(
    editorState.currentMarkerId &&
    bookmarkedIds.has(editorState.currentMarkerId),
  );

  const openAddBookmarkDialog = (markerId: string, snippet: string) => {
    setPendingBookmarkMarkerId(markerId);
    setPendingBookmarkSnippet(snippet.slice(0, 24));
    setBookmarkNoteDraft("");
    setBookmarkDialogMode("create");
    setBookmarkDialogOpen(true);
  };

  // 點擊已經加過書籤的段落時，過去是直接跳「移除書籤」確認——找不到地方可以
  // 調整筆記，只能到大綱面板才找得到編輯入口。改成打開同一個 dialog 的編輯模式，
  // 預先帶入既有筆記；真的要移除書籤則是 dialog 內的次要動作，沿用既有的
  // 移除確認流程，不繞過那道保護。
  const openEditBookmarkDialog = (markerId: string, snippet: string) => {
    setPendingBookmarkMarkerId(markerId);
    setPendingBookmarkSnippet(snippet.slice(0, 24));
    setBookmarkNoteDraft(bookmarkNotesByMarkerId?.get(markerId) ?? "");
    setBookmarkDialogMode("edit");
    setBookmarkDialogOpen(true);
  };

  const handleToggleWritingBookmark = (markerId?: string, snippet?: string) => {
    const targetId = markerId ?? editorState.currentMarkerId;
    if (!targetId) return;
    const resolvedSnippet = snippet ?? currentParagraphText(editor);
    if (bookmarkedIds.has(targetId)) {
      openEditBookmarkDialog(targetId, resolvedSnippet);
      return;
    }
    openAddBookmarkDialog(targetId, resolvedSnippet);
  };

  const handleConfirmBookmarkDialog = () => {
    if (!pendingBookmarkMarkerId) return;
    if (bookmarkDialogMode === "edit") {
      onSaveBookmarkNote?.(pendingBookmarkMarkerId, bookmarkNoteDraft.trim());
    } else {
      onAddBookmark?.(pendingBookmarkMarkerId, bookmarkNoteDraft.trim());
    }
    setBookmarkDialogOpen(false);
    setPendingBookmarkMarkerId(null);
  };

  // Dialog 裡的「移除書籤」只是把既有的移除確認流程接手過來，不是另外刻一套。
  const handleRequestRemoveBookmarkFromDialog = () => {
    if (!pendingBookmarkMarkerId) return;
    setPendingRemoveMarkerId(pendingBookmarkMarkerId);
    setBookmarkDialogOpen(false);
    setPendingBookmarkMarkerId(null);
  };

  const handleConfirmRemoveBookmark = () => {
    if (!pendingRemoveMarkerId) return;
    onRemoveBookmark?.(pendingRemoveMarkerId);
    setPendingRemoveMarkerId(null);
  };

  // hover 在編輯區內任何地方時，往上找最近的 .wysiwyg-has-comment（事件代理，不用替
  // 每個註解範圍個別掛 listener）。註解文字直接讀 InlineComment mark 的 renderHTML
  // 附加的 data-comment，定位資訊用 getBoundingClientRect()，所以 tooltip 用
  // position: fixed 直接對齊。
  const handleEditorMouseOver = (event: MouseEvent<HTMLDivElement>) => {
    const eventTarget = event.target as HTMLElement;

    const commentTarget = eventTarget.closest<HTMLElement>(
      ".wysiwyg-has-comment",
    );
    const comment = commentTarget?.dataset.comment ?? "";
    const commentRefs = commentTarget?.dataset.commentRefs ?? "";
    if (commentTarget && (comment || commentRefs)) {
      setHoveredComment({
        text: comment,
        refs: commentRefs,
        rect: commentTarget.getBoundingClientRect(),
      });
    }

    const footnoteTarget = eventTarget.closest<HTMLElement>(
      ".wysiwyg-has-footnote",
    );
    const note = footnoteTarget?.dataset.note;
    if (footnoteTarget && note) {
      setHoveredFootnote({
        text: note,
        rect: footnoteTarget.getBoundingClientRect(),
      });
    }

    const paragraphTarget =
      eventTarget.closest<HTMLElement>("[data-marker-id]");
    const markerId = paragraphTarget?.dataset.markerId;
    if (paragraphTarget && markerId) {
      cancelHoveredParagraphHide();
      setHoveredParagraph({
        markerId,
        rect: paragraphTarget.getBoundingClientRect(),
      });
    }
  };

  // 點內文的設定／故事連結：開參照卡看那則設定或那篇故事的已存檔版本，不跳頁；游標照常落在點的位置
  const handleEditorClick = (event: MouseEvent<HTMLDivElement>) => {
    const href = (event.target as HTMLElement)
      .closest(".wysiwyg-link")
      ?.getAttribute("href");
    if (!href || !projectPublicId) return;
    const loreId = loreIdFromHref(href);
    const storyId = storyIdFromHref(href);
    if (loreId) openRefCard([{ kind: "lore", publicId: loreId }], 0);
    else if (storyId) openRefCard([{ kind: "story", publicId: storyId }], 0);
  };

  const handleEditorMouseOut = (event: MouseEvent<HTMLDivElement>) => {
    const relatedTarget = event.relatedTarget as HTMLElement | null;
    // 移進有參照的註解 tooltip（要點 chip）時不收掉，改由 tooltip 自己的 onMouseLeave 收
    if (
      !relatedTarget?.closest(".wysiwyg-has-comment") &&
      !relatedTarget?.closest(`[${COMMENT_TOOLTIP_ATTR}]`)
    ) {
      setHoveredComment(null);
    }
    if (!relatedTarget?.closest(".wysiwyg-has-footnote")) {
      setHoveredFootnote(null);
    }
    if (
      !relatedTarget?.closest("[data-marker-id]") &&
      !relatedTarget?.closest("[data-writing-bookmark-gutter]")
    ) {
      // 不直接收掉，先給一小段緩衝時間讓滑鼠跨過段落跟 icon 之間的空隙——
      // 真的移到 icon 上會由 icon 自己的 onMouseEnter 取消這個 timeout。
      cancelHoveredParagraphHide();
      hoveredParagraphHideTimeoutRef.current = window.setTimeout(() => {
        setHoveredParagraph(null);
        hoveredParagraphHideTimeoutRef.current = null;
      }, 200);
    }
  };

  // 右鍵點哪裡，就把選取範圍移到那個位置（posAtCoords 換算螢幕座標成文件內位置），
  // 不管那段目前有沒有註解都適用——不像 hover 高亮，只有已經有註解的段落才有
  // .wysiwyg-has-comment 可以定位，右鍵選單要對「還沒加註解」的段落也能開。
  //
  // 但如果使用者已經選了一段文字、在選取範圍「裡面」按右鍵（想對這段文字套格式），
  // 不能把選取範圍收合成右鍵點的那個單一位置——不然選取範圍就沒了，右鍵選單裡的
  // 粗體/顏色/連結等動作會套用到「空選取」上，等於失效。只有右鍵點在選取範圍「外面」
  // 時才收合成單點（沿用原本「右鍵任何地方都能開加註解選單」的行為）。
  const handleEditorContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    // 觸控裝置直接放行，不搶這個事件、不動選取範圍——讓原生長按選字／系統選單接手，
    // 格式化改靠已經驗證過的 bubble menu（選字後自動跳出）跟 slash 選單（空段落插入
    // 區塊），這兩個入口本來就涵蓋右鍵選單能做的事，不需要另外做行動版工具列。
    if (isTouchPrimaryDevice()) return;
    event.preventDefault();
    const result = editor.view.posAtCoords({
      left: event.clientX,
      top: event.clientY,
    });
    if (!result) return;
    const { from, to } = editor.state.selection;
    const clickedInsideSelection = result.pos >= from && result.pos <= to;
    if (!clickedInsideSelection) {
      const clickedAssetImage = (event.target as HTMLElement).closest(
        "[data-asset-layout]",
      );
      if (clickedAssetImage) {
        const state = editor.view.state;
        const pos = [result.inside, result.pos, result.pos - 1].find(
          (candidate) =>
            candidate >= 0 &&
            state.doc.nodeAt(candidate)?.type.name === "assetImage",
        );
        if (pos !== undefined) {
          editor.view.dispatch(
            state.tr.setSelection(NodeSelection.create(state.doc, pos)),
          );
        } else {
          editor.commands.setTextSelection(result.pos);
        }
      } else {
        editor.commands.setTextSelection(result.pos);
      }
    }
    setContextMenuPosition({ x: event.clientX, y: event.clientY });
  };

  const closeContextMenu = () => setContextMenuPosition(null);

  // 開連結 Dialog：如果游標目前就在一個既有連結裡，把 href/target 帶出來預填，
  // 這樣「編輯連結」跟「新增連結」共用同一個 Dialog，使用者不用先移除再重加。
  const handleOpenLinkDialog = (mode?: LinkMode) => {
    const existingHref = editor.getAttributes("link").href as
      string | undefined;
    const existingTarget = editor.getAttributes("link").target as
      string | undefined;
    setLinkDialogInitial((prev) => ({
      key: prev.key + 1,
      href: existingHref,
      target: existingTarget,
      mode,
    }));
    setLinkDialogOpen(true);
  };

  // extendMarkRange 先把選取範圍延伸到涵蓋整個既有連結——不然編輯連結時，如果游標只是
  // 落在連結中間（沒有主動選取整段文字），setLink 只會套用到目前的空選取範圍，等於沒改到。
  const handleConfirmLink = (href: string, target?: "_blank") => {
    editor
      .chain()
      .focus()
      .extendMarkRange("link")
      .setLink({ href, target })
      .run();
    setLinkDialogOpen(false);
  };

  const handleRemoveLink = () => {
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    setLinkDialogOpen(false);
  };

  // 跟連結一樣：游標落在既有腳注中間時，getAttributes 就能讀到目前生效的 note，
  // 帶出來預填，讓「編輯腳注」跟「加腳注」共用同一個 Dialog。
  const handleOpenFootnoteDialog = () => {
    const existingNote = editor.getAttributes("footnote").note as
      string | undefined;
    setPendingHadExistingFootnote(Boolean(existingNote));
    setFootnoteDraft(existingNote ?? "");
    setFootnoteDialogOpen(true);
  };

  // extendMarkRange 原因同連結：避免游標只是落在腳注中間（沒有主動選取整段文字）時，
  // setFootnote 只套用到空選取範圍，等於沒改到既有腳注。
  const handleConfirmFootnote = () => {
    const note = footnoteDraft.trim();
    if (note === "") return;
    editor
      .chain()
      .focus()
      .extendMarkRange("footnote")
      .setFootnote({ note })
      .run();
    setFootnoteDialogOpen(false);
  };

  const handleRemoveFootnote = () => {
    editor.chain().focus().extendMarkRange("footnote").unsetFootnote().run();
    setFootnoteDialogOpen(false);
  };

  // 匯出標準 markdown 檔：value 是父層同步回來的最新內容（onUpdate → onChange →
  // 父層 state → value prop），不用另外從 editor 重新序列化。純前端下載，不經後端。
  const handleExportMarkdown = () => {
    const markdown = exportContentToMarkdown(value);
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = buildExportFileName(exportBaseName ?? "");
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleRequestAI = () => {
    const { from, to } = editor.state.selection;
    const selectedText = editor.state.doc.textBetween(from, to, "\n");
    const selectionEndMarkerId = editor.state.selection.$to.parent.attrs
      .markerId as string | undefined;
    onSelectionAgentTrigger?.({
      mode: "custom_selection",
      selectedText: selectedText.trim() || currentParagraphText(editor),
      instruction: "",
      scope: selectedText.trim() ? "selection" : "block",
      markerId:
        selectionEndMarkerId || currentParagraphMarkerId(editor) || undefined,
    });
    // 文字與 marker 已在上面完成 snapshot；收合 selection 才能讓 BubbleMenu 立即消失，
    // 避免 AI 工作區展開後格式列仍浮在原文上方。
    editor.chain().setTextSelection(to).blur().run();
  };

  // Command Registry（wysiwygCore/commands.ts）共用的執行環境：右鍵選單、slash、
  // Bubble Menu、文件 action 區都靠同一份 context 呼叫 command.run。dialog 開關動作
  // （連結／腳注／註解）本來就是這個元件自己的 useState，command 只是呼叫既有 handler。
  const commandContext: WysiwygCommandContext = {
    isFeatureEnabled,
    canExportMarkdown: exportBaseName !== undefined,
    canInsertAsset: assetEnabled && onRequestInsertAsset !== undefined,
    canAskAI: hasSavedTarget && onSelectionAgentTrigger !== undefined,
    openLinkDialog: () => handleOpenLinkDialog(),
    canLinkProject: Boolean(projectPublicId),
    openLoreLinkDialog: () => handleOpenLinkDialog("lore"),
    openStoryLinkDialog: () => handleOpenLinkDialog("story"),
    openFootnoteDialog: handleOpenFootnoteDialog,
    openCommentDialog: handleOpenCommentDialog,
    openAssetPicker: () => onRequestInsertAsset?.(),
    openAI: handleRequestAI,
    exportMarkdown: handleExportMarkdown,
    openFindReplace,
  };
  slashCommandContextStore.set(commandContext);

  const toolbar = (
    <StorytellerWysiwygToolbar
      editor={editor}
      commandContext={commandContext}
      enabledFeatures={enabledFeatures}
      toolbarExtra={toolbarExtra}
      placement={toolbarPlacement}
    />
  );

  const bottomToolbar = toolbarPlacement === "bottom";

  return (
    <Box
      data-storyteller-wysiwyg-root={
        bottomToolbar ? "bottom-toolbar" : "top-toolbar"
      }
      sx={
        bottomToolbar
          ? {
              display: "flex",
              flexDirection: "column",
              height: fitParentHeight ? 1 : BOTTOM_TOOLBAR_EDITOR_HEIGHT,
              minWidth: 0,
              overflow: "hidden",
            }
          : undefined
      }
    >
      {toolbarPlacement === "top" && toolbar}

      {/* 外框承接高度，讓捲軸游標標記與「回到輸入位置」能疊在捲動容器上（見 StorytellerEditorCaretFocus） */}
      <Box
        sx={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          // 底部工具列模式下，整個 editor frame 才吃高度；這層只負責正文捲動，
          // 避免 command bar 被長內容推到 viewport 外。
          height: bottomToolbar
            ? undefined
            : { xs: 420, md: "calc(100vh - 300px)" },
          minHeight: bottomToolbar ? 0 : { md: 480 },
          flex: bottomToolbar ? 1 : undefined,
        }}
      >
        <Box
          ref={scrollRef}
          sx={{
            px: { xs: 0, md: 1 },
            py: { xs: 1, md: 1.5 },
            flex: 1,
            minHeight: 0,
            overflow: "auto",
            scrollbarWidth: "thin",
          }}
        >
          <Box
            sx={[
              HEADING_TYPOGRAPHY_SX,
              COMMENT_HIGHLIGHT_SX,
              FIND_HIGHLIGHT_SX,
              INLINE_COLOR_SX,
              linkStatusSx,
              FOOTNOTE_HIGHLIGHT_SX,
              PLACEHOLDER_SX,
              BLOCK_KIND_SX,
              STORYTELLER_CODE_BLOCK_SX,
              CLEAR_FLOATING_ASSET_SX,
              bookmarkHighlightSx,
              CARET_BLOCK_SX,
              {
                // 文字設定只套正文（.ProseMirror），同層的 bubble menu／表格選單不受影響。
                // 標題是 em，會跟著字級等比縮放；行距要蓋掉 HEADING_TYPOGRAPHY_SX 裡段落寫死的
                // 1.5（標題維持 1.5）。code block 用自己的 rem 字級與等寬字體，不受影響。
                // 要排在 AI 錨點規則前面：兩邊 specificity 相同，後面的才會蓋過前面
                "& .ProseMirror": {
                  minHeight: { xs: 360, md: 520 },
                  outline: "none",
                  pb: 10,
                  fontFamily: TYPOGRAPHY_FONT_FAMILIES[typography.fontFamily],
                  fontSize: `${typography.fontSize}px`,
                  "& p, & li, & blockquote, & td, & th": {
                    lineHeight: typography.lineHeight,
                  },
                },
                '& [data-storyteller-ai-inline-anchor="true"]': {
                  // AI 面板 portal 進正文裡，還原成整站字體與原本的段落行距，不吃文字設定
                  typography: "body1",
                  "& p, & li, & blockquote, & td, & th": { lineHeight: 1.5 },
                  display: "block",
                  width: "100%",
                  height: { xs: 500, md: 600 },
                  minHeight: { xs: 420, md: 480 },
                  my: 2,
                },
              },
            ]}
            onMouseOver={handleEditorMouseOver}
            onMouseOut={handleEditorMouseOut}
            onClick={handleEditorClick}
            onContextMenu={handleEditorContextMenu}
          >
            <EditorContent editor={editor} />
            <StorytellerWysiwygBubbleMenu
              editor={editor}
              commandContext={commandContext}
              hasSavedTarget={hasSavedTarget}
              onRequestAI={
                onSelectionAgentTrigger ? handleRequestAI : undefined
              }
            />
            <StorytellerWysiwygTableMenu editor={editor} />
            {inlineAssistantHost && inlineAssistant
              ? createPortal(
                  inlineAssistant,
                  inlineAssistantHost,
                  "storyteller-ai-inline-workspace",
                )
              : null}
          </Box>
        </Box>
        <StorytellerEditorCaretFocus
          editor={editor}
          scrollRef={scrollRef}
          memoryKey={caretMemoryKey}
        />
        {findBar && (
          <StorytellerFindBar
            key={findBar.key}
            editor={editor}
            initialQuery={findBar.query}
            onClose={() => setFindBar(null)}
          />
        )}
      </Box>

      {toolbarPlacement === "bottom" && (
        <StorytellerWysiwygBottomBar
          status={bottomStatusContent}
          toolbar={toolbar}
          action={bottomActionContent}
        />
      )}

      <StorytellerWysiwygContextMenu
        editor={editor}
        position={contextMenuPosition}
        onClose={closeContextMenu}
        commandContext={commandContext}
        onRemoveLink={handleRemoveLink}
        onRemoveFootnote={handleRemoveFootnote}
        onRemoveComment={handleRemoveComment}
        hasLink={editorState.hasLink}
        hasFootnote={editorState.hasFootnote}
        hasComment={editorState.hasComment}
        hasSelection={editorState.hasSelection}
        hasSavedTarget={hasSavedTarget}
        isCurrentParagraphEmpty={editorState.isCurrentParagraphEmpty}
        hasAssetImage={editorState.hasAssetImage}
        onRequestAI={onSelectionAgentTrigger ? handleRequestAI : undefined}
        canWritingBookmark={Boolean(
          onAddBookmark && onSaveBookmarkNote && onRemoveBookmark,
        )}
        isCurrentParagraphBookmarked={isCurrentParagraphBookmarked}
        writingBookmarkDisabledReason={
          !canBookmark
            ? t("writer:editor.bookmarkSaveFirst")
            : !editorState.currentMarkerId
              ? t("writer:editor.bookmarkUnavailable")
              : undefined
        }
        onToggleWritingBookmark={() => handleToggleWritingBookmark()}
        onFindSelection={openFindReplace}
      />

      <Dialog
        open={commentDialogOpen}
        onClose={() => setCommentDialogOpen(false)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          {pendingHadExistingComment
            ? t("writer:editor.editComment")
            : t("writer:editor.addComment")}
        </DialogTitle>
        <DialogContent>
          {pendingSnippet && (
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              {t("writer:editor.commentAttached", { text: pendingSnippet })}
            </Typography>
          )}
          <TextField
            autoFocus
            fullWidth
            multiline
            minRows={3}
            label={t("writer:editor.commentContent")}
            value={commentDraft}
            onChange={(event) => setCommentDraft(event.target.value)}
          />
          {/* 參照要查同專案的故事／設定，沒有專案（例如 wysiwyg-demo）就不開放 */}
          {projectPublicId && (
            <CommentRefsField
              projectPublicId={projectPublicId}
              refs={pendingCommentRefs}
              onChange={setPendingCommentRefs}
            />
          )}
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: "block", mt: 2, mb: 1 }}
          >
            {t("writer:editor.backgroundColor")}
          </Typography>
          <Stack direction="row" spacing={1}>
            {COMMENT_COLOR_VALUES.map((color) => (
              <Tooltip
                key={color}
                title={t(`writer:editor.colors.${color}`)}
              >
                <Box
                  component="button"
                  type="button"
                  aria-label={t(`writer:editor.colors.${color}`)}
                  aria-pressed={pendingCommentColor === color}
                  onClick={() => setPendingCommentColor(color)}
                  sx={{
                    width: 28,
                    height: 28,
                    borderRadius: "50%",
                    border: "2px solid",
                    borderColor:
                      pendingCommentColor === color
                        ? "text.primary"
                        : "transparent",
                    bgcolor: COMMENT_COLOR_STYLES[color].border,
                    cursor: "pointer",
                    p: 0,
                  }}
                />
              </Tooltip>
            ))}
          </Stack>
        </DialogContent>
        <DialogActions>
          {pendingHadExistingComment && (
            <Button
              color="error"
              onClick={handleRemoveComment}
              sx={{ mr: "auto" }}
            >
              {t("writer:editor.removeComment")}
            </Button>
          )}
          <Button onClick={() => setCommentDialogOpen(false)}>
            {t("writer:common.cancel")}
          </Button>
          <Button
            variant="contained"
            onClick={handleConfirmComment}
            disabled={!canConfirmComment}
          >
            {pendingHadExistingComment
              ? t("writer:editor.updateComment")
              : t("writer:editor.createComment")}
          </Button>
        </DialogActions>
      </Dialog>

      <StorytellerWysiwygLinkDialog
        key={linkDialogInitial.key}
        open={linkDialogOpen}
        initialHref={linkDialogInitial.href}
        initialTarget={linkDialogInitial.target}
        initialMode={linkDialogInitial.mode}
        projectPublicId={projectPublicId}
        onClose={() => setLinkDialogOpen(false)}
        onConfirm={handleConfirmLink}
        onRemove={handleRemoveLink}
      />

      <Dialog
        open={footnoteDialogOpen}
        onClose={() => setFootnoteDialogOpen(false)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          {pendingHadExistingFootnote
            ? t("writer:editor.editFootnote")
            : t("writer:editor.addFootnote")}
        </DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            multiline
            minRows={3}
            label={t("writer:editor.footnoteContent")}
            value={footnoteDraft}
            onChange={(event) => setFootnoteDraft(event.target.value)}
          />
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: "block", mt: 1 }}
          >
            {t("writer:editor.footnoteHelp")}
          </Typography>
        </DialogContent>
        <DialogActions>
          {pendingHadExistingFootnote && (
            <Button
              color="error"
              onClick={handleRemoveFootnote}
              sx={{ mr: "auto" }}
            >
              {t("writer:editor.removeFootnote")}
            </Button>
          )}
          <Button onClick={() => setFootnoteDialogOpen(false)}>
            {t("writer:common.cancel")}
          </Button>
          <Button
            variant="contained"
            onClick={handleConfirmFootnote}
            disabled={footnoteDraft.trim() === ""}
          >
            {pendingHadExistingFootnote
              ? t("writer:editor.updateFootnote")
              : t("writer:editor.createFootnote")}
          </Button>
        </DialogActions>
      </Dialog>

      {hoveredComment && (
        <CommentTooltip
          hovered={hoveredComment}
          projectPublicId={projectPublicId}
          onOpenRefs={(refs, active) => {
            setHoveredComment(null);
            openRefCard(refs, active);
          }}
          onLeave={() => setHoveredComment(null)}
        />
      )}
      {refCard && (
        <CommentRefCard
          key={refCard.key}
          projectPublicId={projectPublicId}
          initial={refCard}
          onClose={() => setRefCard(null)}
        />
      )}

      {hoveredParagraph && onAddBookmark && onRemoveBookmark && (
        <Tooltip
          title={
            !canBookmark
              ? t("writer:editor.bookmarkSaveFirst")
              : bookmarkedIds.has(hoveredParagraph.markerId)
                ? t("writer:editor.editBookmark")
                : t("writer:editor.addBookmark")
          }
        >
          <IconButton
            data-writing-bookmark-gutter=""
            size="small"
            disabled={!canBookmark}
            aria-label={
              bookmarkedIds.has(hoveredParagraph.markerId)
                ? t("writer:editor.editBookmark")
                : t("writer:editor.addBookmark")
            }
            onMouseEnter={cancelHoveredParagraphHide}
            onMouseLeave={() => setHoveredParagraph(null)}
            onClick={() => {
              const paragraph = editor.view.dom.querySelector(
                `[data-marker-id="${hoveredParagraph.markerId}"]`,
              );
              handleToggleWritingBookmark(
                hoveredParagraph.markerId,
                bookmarkPreviewFromMarkerElement(paragraph),
              );
            }}
            sx={{
              position: "fixed",
              top: hoveredParagraph.rect.top + 2,
              left: Math.max(8, hoveredParagraph.rect.left - 36),
              zIndex: 6,
              bgcolor: "background.paper",
              boxShadow: 1,
              "&:hover": { bgcolor: "background.paper" },
            }}
          >
            {bookmarkedIds.has(hoveredParagraph.markerId) ? (
              <BookmarkIcon fontSize="small" color="warning" />
            ) : (
              <BookmarkBorderIcon fontSize="small" />
            )}
          </IconButton>
        </Tooltip>
      )}

      <StorytellerWritingBookmarkDialog
        open={bookmarkDialogOpen}
        mode={bookmarkDialogMode}
        snippet={pendingBookmarkSnippet}
        note={bookmarkNoteDraft}
        onNoteChange={setBookmarkNoteDraft}
        onClose={() => setBookmarkDialogOpen(false)}
        onConfirm={handleConfirmBookmarkDialog}
        onRemove={
          bookmarkDialogMode === "edit"
            ? handleRequestRemoveBookmarkFromDialog
            : undefined
        }
      />

      <StorytellerMascotDialog
        open={pendingRemoveMarkerId !== null}
        state="danger"
        eyebrow={t("writer:editor.removeBookmark")}
        title={t("writer:editor.removeBookmarkTitle")}
        description={t("writer:editor.removeBookmarkDescription")}
        onClose={() => setPendingRemoveMarkerId(null)}
        actions={
          <>
            <Button onClick={() => setPendingRemoveMarkerId(null)}>
              {t("writer:common.cancel")}
            </Button>
            <Button
              color="error"
              variant="contained"
              onClick={handleConfirmRemoveBookmark}
            >
              {t("writer:common.delete")}
            </Button>
          </>
        }
      />

      {hoveredFootnote && (
        <Box
          sx={{
            position: "fixed",
            top: hoveredFootnote.rect.bottom + 6,
            left: hoveredFootnote.rect.left,
            zIndex: 9999,
            maxWidth: 320,
            pointerEvents: "none",
          }}
        >
          <Paper elevation={8} sx={{ p: 1.5, bgcolor: "grey.900" }}>
            <Typography variant="body2" sx={{ color: "common.white" }}>
              {renderFootnoteNote(hoveredFootnote.text)}
            </Typography>
            <Typography
              variant="caption"
              sx={{ color: "grey.400", display: "block", mt: 0.5 }}
            >
              {t("writer:editor.footnoteEditHelp")}
            </Typography>
          </Paper>
        </Box>
      )}
    </Box>
  );
});

function StorytellerWysiwygBottomBar({
  status,
  toolbar,
  action,
}: {
  status?: ReactNode;
  toolbar: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Box
      data-storyteller-wysiwyg-bottom-bar
      sx={{
        flexShrink: 0,
        zIndex: 3,
        mx: { xs: -1.5, md: -1 },
        px: { xs: 1.5, md: 1 },
        py: 0.75,
        borderTop: 1,
        borderColor: "divider",
        bgcolor: (theme) => alpha(theme.palette.background.default, 0.94),
        backdropFilter: "blur(10px)",
      }}
    >
      <Stack
        direction="row"
        spacing={1}
        alignItems="center"
        justifyContent={{ xs: "flex-start", sm: "space-between" }}
        flexWrap="wrap"
        useFlexGap
        sx={{ minHeight: 34 }}
      >
        {/* 狀態已收成 icon（WorkspaceEditorStatusInfo），不再預留 360px，手機上才能跟工具列擠同一行 */}
        <Box sx={{ flex: "1 1 auto", minWidth: 0 }}>{status}</Box>
        <Stack
          direction="row"
          spacing={0.5}
          alignItems="center"
          justifyContent="flex-end"
          flexWrap="wrap"
          useFlexGap
          sx={{ flex: "0 1 auto", minWidth: 0, maxWidth: 1, ml: "auto" }}
        >
          {toolbar}
          {action}
        </Stack>
      </Stack>
    </Box>
  );
}
