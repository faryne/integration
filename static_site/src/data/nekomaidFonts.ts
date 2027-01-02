/**
 * neko.maid.tw 的字體，跟 App 同一套圓體。vite-plugins/nekomaidEntry.ts 也會用到，不要 import 其他模組。
 * 一個粗細一個網址：同一個網址要多種粗細時，Google 只給比較大的 TTF，分開要才是 WOFF2。
 * 只載入 400 與 700；500 會用 400 顯示，800、900 會用 700 顯示。
 */
export const nekomaidFontUrls = [400, 700].map(
  (weight) =>
    `https://fonts.googleapis.com/css2?family=Chiron+GoRound+TC:wght@${weight}&display=swap`,
);
