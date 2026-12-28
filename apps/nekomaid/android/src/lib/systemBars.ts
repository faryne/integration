import { SystemBars, SystemBarsStyle } from "@capacitor/core";
import { useEffect } from "react";

/** 黑底頁面（作品頁、全螢幕）把狀態列圖示換成白色，離開時換回來 */
export function useDarkSystemBars() {
  useEffect(() => {
    // 瀏覽器開發時沒有系統列，忽略錯誤
    const setStyle = (style: SystemBarsStyle) =>
      void SystemBars.setStyle({ style }).catch(() => undefined);
    setStyle(SystemBarsStyle.Dark);
    return () => setStyle(SystemBarsStyle.Light);
  }, []);
}
