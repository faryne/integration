import { createContext, useContext, type ReactNode } from "react";
import type {
  StorytellerAsset,
  StorytellerLore,
  StorytellerStory,
} from "@/types/storyteller.ts";

// 編輯器（連結對話框、設定連結提示、資產圖片、資產選擇對話框）需要的資料，由外層注入而不是直接呼叫網站 API：
// 網站用 react-query hook（見 apis/storyteller/editorData.tsx，掛在 StorytellerLayout），
// SteamLoom Writer 桌面版走 Go 綁定。這樣編輯器本體不會把 axios／登入狀態一起拖進 Writer。
// hook 欄位本身就是 hook，provider 的 value 要是固定物件（模組層常數），否則 hook 順序會亂。
// 型別只列編輯器真的用到的欄位，Writer 端不用湊出整份 StorytellerLore／StorytellerAsset。
export type EditorLore = Pick<
  StorytellerLore,
  "public_id" | "title" | "status"
>;
// 故事連結對話框／失效連結標示用；is_volume 讓編輯器自己濾掉冊（冊不能當連結目標）
export type EditorStory = Pick<
  StorytellerStory,
  "public_id" | "title" | "status" | "is_volume"
>;
export type EditorAsset = Pick<
  StorytellerAsset,
  "preview_url" | "title" | "original_filename"
>;
// 資產選擇對話框列出、選取後交給呼叫端的資產欄位
export type EditorPickerAsset = Pick<
  StorytellerAsset,
  | "public_id"
  | "preview_url"
  | "alt_text"
  | "title"
  | "original_filename"
  | "mime_type"
>;
export interface StorytellerEditorData {
  useLores: (projectPublicId?: string) => {
    data?: EditorLore[];
    isSuccess: boolean;
    isLoading: boolean;
  };
  useStories: (projectPublicId?: string) => {
    data?: EditorStory[];
    isSuccess: boolean;
    isLoading: boolean;
  };
  useAsset: (
    projectPublicId?: string,
    assetPublicId?: string,
  ) => { data?: EditorAsset; isLoading: boolean };
  // projectPublicId 為 undefined 時（例如對話框關著）不要抓
  useAssets: (
    projectPublicId: string | undefined,
    page: number,
    pageSize: number,
    keyword: string,
  ) => {
    data?: { assets: EditorPickerAsset[]; total_count: number };
    isLoading: boolean;
  };
  // 資產選擇對話框沒有資產時的「去上傳」動作；沒有提供就不顯示
  assetUploadAction?: (projectPublicId: string) => ReactNode;
  // 宿主自己的「選一張圖並上傳成資產」（Writer：原生選檔＋Go 上傳，因為 S3 直傳無法經 Writer 轉發）。
  // 回傳 null 代表作者取消選檔；沒有提供時，封面編輯器維持網站的 <input type="file"> 上傳。
  pickAndUploadImage?: (
    projectPublicId: string,
  ) => Promise<EditorPickerAsset | null>;
}

// 沒有 provider（例如 wysiwyg-demo、單元測試）時當作沒有資料：設定清單不載入、圖片只用節點上的 src
const emptyEditorData: StorytellerEditorData = {
  useLores: () => ({ data: undefined, isSuccess: false, isLoading: false }),
  useStories: () => ({ data: undefined, isSuccess: false, isLoading: false }),
  useAsset: () => ({ data: undefined, isLoading: false }),
  useAssets: () => ({ data: undefined, isLoading: false }),
};

export const StorytellerEditorDataContext =
  createContext<StorytellerEditorData>(emptyEditorData);

export const useEditorData = () => useContext(StorytellerEditorDataContext);
export const useEditorLores = (projectPublicId?: string) =>
  useEditorData().useLores(projectPublicId);
// 編輯器只拿得到「可以當連結目標」的故事：冊在這裡就濾掉
export const useEditorStories = (projectPublicId?: string) => {
  const query = useEditorData().useStories(projectPublicId);
  return { ...query, data: query.data?.filter((story) => !story.is_volume) };
};
export const useEditorAsset = (
  projectPublicId?: string,
  assetPublicId?: string,
) => useEditorData().useAsset(projectPublicId, assetPublicId);
