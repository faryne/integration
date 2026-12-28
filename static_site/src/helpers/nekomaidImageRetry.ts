import { useRef } from "react";

const maxAttempts = 3;
const cooldownMs = 30_000;

/**
 * signed url 逾時（頁面閒置太久）造成圖片載入失敗時，重新打 API 換一批新的簽名網址。
 * 一定要有重試上限與冷卻時間：如果圖片是因為其他原因（CDN 掛掉、網路擋掉）
 * 而不是單純過期而失敗，重新拿到的網址還是會壞，不做限制的話會無限重打 API。
 */
export function useNekomaidImageRetry(
  artworkKey: string,
  detail: { isFetching: boolean; refetch: () => unknown },
) {
  const retryRef = useRef({ artworkKey: "", attempts: 0, lastAt: 0 });

  return () => {
    if (retryRef.current.artworkKey !== artworkKey) {
      retryRef.current = { artworkKey, attempts: 0, lastAt: 0 };
    }
    const state = retryRef.current;
    const now = Date.now();
    if (state.attempts >= maxAttempts || now - state.lastAt < cooldownMs) {
      return;
    }
    state.attempts += 1;
    state.lastAt = now;
    if (!detail.isFetching) {
      detail.refetch();
    }
  };
}
