// 作品目前看到第幾張；作品頁與全螢幕共用，互相切換時停在同一張。關掉 App 就重算
const positions = new Map<string, number>();

export const getPagePosition = (key: string) => positions.get(key) ?? 0;
export const setPagePosition = (key: string, index: number) =>
  void positions.set(key, index);
