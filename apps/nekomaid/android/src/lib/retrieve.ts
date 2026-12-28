import axios from "axios";
import type { NavigateFunction } from "react-router-dom";

import { parseNekomaidTargetUrl } from "@/helpers/nekomaidForbidden.ts";
import {
  addRecord,
  patchRecord,
  type RetrieveRecord,
} from "@app/lib/retrieveHistory.ts";
import { showSnack } from "@app/lib/snack.ts";

type Result = Pick<RetrieveRecord, "status" | "path" | "message">;

/** 把抓圖 API 的回應轉成紀錄的狀態；後端見 controller/nekomaid/retrieve.go */
export function toRetrieveResult(
  status: number,
  body: { url?: string; error?: string },
): Result {
  const path = body.url ? new URL(body.url).pathname : undefined;
  if (status === 201) return { status: "done", path };
  if (status === 202) return { status: "queued", path };
  if (status === 208) return { status: "exists", path };
  if (status === 403) return { status: "forbidden" };
  // 只有次數限制的訊息是寫給使用者看的，其他是伺服器內部的錯誤
  if (status === 429) return { status: "failed", message: body.error };
  // nginx 等太久先斷線，伺服器可能還在抓
  if (status === 504) return { status: "failed", message: "沒有收到結果" };
  return { status: "failed", message: "可能已刪除，或原站限制觀看" };
}

async function requestRetrieve(site: string, artworkId: string) {
  try {
    const response = await axios.post(
      `${import.meta.env.VITE_API_BASE}/nekomaid/retrieve.json`,
      new URLSearchParams({ site, artwork_id: artworkId }),
      { validateStatus: () => true },
    );
    return toRetrieveResult(response.status, response.data);
  } catch {
    return { status: "failed", message: "連線失敗" } satisfies Result;
  }
}

/** 送出抓圖並記到紀錄；結果直接更新在紀錄上 */
export async function retrieveArtwork(site: string, artworkId: string) {
  const key = { site, artworkId };
  addRecord({ ...key, status: "sending", createdAt: Date.now() });
  patchRecord(key, await requestRetrieve(site, artworkId));
}

/**
 * 處理分享來或貼上的文字：來源站的作品就開始抓，本站的作品直接打開。
 * 回傳有沒有認出作品；認不出時已經顯示原因
 */
export function handleRetrieveText(text: string, navigate: NavigateFunction) {
  const target = parseNekomaidTargetUrl(text);
  if (!target) {
    showSnack("找不到 Pixiv、Niconico 靜畫或 TINAMI 的作品網址");
    return false;
  }
  const [site, authorId, artworkId] = target;
  if (!artworkId) {
    showSnack("這是畫師頁，請改用作品頁的網址");
    return false;
  }
  // 只有本站網址會同時有畫師和作品
  if (authorId) {
    void navigate(`/${site}/${authorId}/${artworkId}`);
    return true;
  }
  void retrieveArtwork(site, artworkId);
  return true;
}
