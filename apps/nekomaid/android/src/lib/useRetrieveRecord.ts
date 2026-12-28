import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { useEffect } from "react";

import type { CommonResponse } from "@/apis/interfaces.ts";
import { isR18Artwork } from "@/helpers/nekomaid.ts";
import type { NekomaidArtworkDetailResponse } from "@/types/nekomaid.ts";
import { artworkThumb } from "@app/lib/photo.ts";
import { patchRecord, type RetrieveRecord } from "@app/lib/retrieveHistory.ts";

const pollMs = 10_000;
const giveUpMs = 10 * 60_000;

/**
 * 補上作品名稱與縮圖。背景抓的作品沒有進度 API，只能定時查作品頁，查得到就是抓好了；
 * 超過 10 分鐘不再自動查（slow），伺服器抓失敗時也是停在這裡。
 */
export function useRetrieveRecord(record: RetrieveRecord) {
  const { site, artworkId, status, path, createdAt } = record;
  const query = useQuery({
    queryKey: ["nekomaid", "retrieve", path, createdAt],
    enabled: Boolean(path) && !record.title,
    queryFn: async () => {
      // 還沒抓好時是 404，不當成錯誤；連線失敗也等下一次再查
      const response = await axios
        .get<CommonResponse<NekomaidArtworkDetailResponse>>(
          `${import.meta.env.VITE_API_BASE}/nekomaid${path}`,
        )
        .catch(() => null);
      return response?.data.data ?? null;
    },
    refetchInterval: ({ state }) =>
      status === "queued" && !state.data && Date.now() - createdAt < giveUpMs
        ? pollMs
        : false,
    staleTime: 0,
  });

  const detail = query.data;
  useEffect(() => {
    if (!detail) return;
    patchRecord(
      { site, artworkId },
      {
        ...(status === "queued" && { status: "done" }),
        title: detail.artwork.title || "未命名作品",
        authorName: detail.author?.nickname,
        thumb: artworkThumb(detail.artwork),
        isR18: isR18Artwork(detail.artwork),
      },
    );
  }, [detail, site, artworkId, status]);

  // 用最後一次查詢的時間判斷，不用另外計時
  return {
    slow: status === "queued" && query.dataUpdatedAt - createdAt >= giveUpMs,
  };
}
