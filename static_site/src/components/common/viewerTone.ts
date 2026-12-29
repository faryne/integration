/** 看圖區的配色；各站可以換成自己的顏色 */
export interface ViewerTone {
  /** 圖片後面的底色 */
  stage: string;
  /** 目前選中的縮圖外框 */
  accent: string;
  /** 看圖區裡強調按鈕的文字 */
  accentText: string;
}

export const defaultViewerTone: ViewerTone = {
  stage: "#0f172a",
  accent: "#f59e0b",
  accentText: "#fbbf24",
};
