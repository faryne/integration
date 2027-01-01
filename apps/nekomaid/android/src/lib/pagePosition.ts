// 作品目前看到第幾張；作品頁與全螢幕共用，互相切換時停在同一張。關掉 App 就重算
const positions = new Map<string, number>();

/** 連結帶的張數可能超過作品的張數，超過就停在最後一張 */
export const getPagePosition = (key: string, count: number) =>
  Math.min(positions.get(key) ?? 0, Math.max(count - 1, 0));
export const setPagePosition = (key: string, index: number) =>
  void positions.set(key, index);
