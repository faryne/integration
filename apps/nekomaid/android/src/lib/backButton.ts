import { App } from "@capacitor/app";
import { useEffect, useRef } from "react";

type Handler = () => void;
// 打開中的抽屜、對話框；返回鍵先關最後打開的那個
const handlers: Handler[] = [];

/** active 時攔截 Android 返回鍵，例如先收合抽屜而不是離開頁面 */
export function useBackHandler(active: boolean, handler: Handler) {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    if (!active) return;
    const run = () => latest.current();
    handlers.push(run);
    return () => {
      handlers.splice(handlers.indexOf(run), 1);
    };
  }, [active]);
}

/** 返回鍵的順序：關閉覆蓋的畫面 → 回上一頁 → 把 App 縮到背景 */
export function handleBackButton(canGoBack: boolean, goBack: Handler) {
  const handler = handlers.at(-1);
  if (handler) handler();
  else if (canGoBack) goBack();
  else void App.minimizeApp();
}

export function listenBackButton(goBack: Handler) {
  return App.addListener("backButton", ({ canGoBack }) =>
    handleBackButton(canGoBack, goBack),
  );
}
