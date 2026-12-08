// 額度頁「各專案用量」的圓餅圖與列表共用的設定：兩邊要用同一套顏色、同一個
// 「前幾名」門檻，列表的色點才對得上圖上的切片。

// 圓餅圖最多畫幾個專案，其餘併成「其他」——切片太多就比不出大小，顏色也不夠分。
export const QUOTA_CHART_TOP = 5;

// 圓餅圖的邊長（px）；列表旁邊預留同樣大小的位置，圖載入前後版面才不會跳。
export const QUOTA_CHART_SIZE = 180;

// 分類配色：固定順序、不循環，深淺模式各一組（同一色系不同明度）。
// 兩組都跑過色盲可辨識度檢查；淺色模式部分顏色對白底對比不足，所以旁邊一定要有列表。
const sliceColors = {
  light: ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac"],
  dark: ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b"],
};
const otherColor = { light: "#8c8c8c", dark: "#7a7a7a" };

// 第 index 名（依用量由大到小，從 0 起算）的專案用哪個顏色：前幾名各一色，
// 之後一律是「其他」的灰。
export const quotaSliceColor = (index: number, mode: "light" | "dark") =>
  sliceColors[mode][index] ?? otherColor[mode];
