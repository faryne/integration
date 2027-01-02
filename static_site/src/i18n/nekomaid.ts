import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import zhTWCommon from "./zh-TW/common.json";

// neko.maid.tw 的文字都直接寫中文，只有共用元件（影片播放器等）會用到 common 的翻譯，
// 所以只帶正體中文的這一份，不載入其他站與其他語系（全站的在 i18n/index.ts）。
void i18n.use(initReactI18next).init({
  lng: "zh-TW",
  fallbackLng: "zh-TW",
  resources: { "zh-TW": { translation: { common: zhTWCommon } } },
  // React 自己會跳脫，不用 i18next 再處理一次
  interpolation: { escapeValue: false },
});
