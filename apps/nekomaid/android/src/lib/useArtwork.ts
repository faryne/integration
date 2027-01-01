import { useMemo } from "react";
import { useParams } from "react-router-dom";

import { useNekomaidArtworkDetail } from "@/apis/nekomaid/search.ts";
import { isR18Artwork } from "@/helpers/nekomaid.ts";
import { useNekomaidImageRetry } from "@/helpers/nekomaidImageRetry.ts";
import { effectiveRating } from "@app/lib/searchFilters.ts";
import { useSettings } from "@app/lib/settings.ts";

/** 作品頁與全螢幕共用：依網址取作品、判斷 R18、處理原圖網址過期 */
export function useArtwork() {
  const { site = "", authorId = "", artworkId = "" } = useParams();
  const { showR18 } = useSettings();
  const detail = useNekomaidArtworkDetail(site, authorId, artworkId, {
    recommendationRating: effectiveRating({ rating: "" }, showR18),
  });
  const pageKey = `${site}/${authorId}/${artworkId}`;
  const handleImageError = useNekomaidImageRetry(pageKey, detail);
  const artwork = detail.data?.artwork;
  const recommendations = useMemo(
    () =>
      (detail.data?.recommendations ?? []).filter(
        (item) => showR18 || !isR18Artwork(item),
      ),
    [detail.data?.recommendations, showR18],
  );
  return {
    detail,
    artwork,
    recommendations,
    authorName:
      detail.data?.author?.nickname || `作者 ${artwork?.author_id ?? authorId}`,
    blocked: Boolean(artwork && isR18Artwork(artwork) && !showR18),
    pageKey,
    handleImageError,
    /** 重新取作品，換一批新的原圖簽名網址 */
    refetch: async () => (await detail.refetch()).data?.artwork,
  };
}
