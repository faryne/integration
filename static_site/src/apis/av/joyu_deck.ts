import { joyuApi } from "@/apis/av/joyu_me.ts";
import type { Video } from "@/types/av.ts";

// joyu 找配菜：後端照片單、追蹤與行為紀錄挑好一輪（15 張），前端只負責顯示

export interface DeckReason {
  // 空字串是還沒有資料可以推薦，純隨機
  type: "follow" | "taste" | "explore" | "";
  label: string;
}

export interface DeckCard {
  video: Video;
  reason: DeckReason;
}

export const fetchDeck = (uid: string) =>
  joyuApi<DeckCard[]>("GET", "/deck", { uid });
