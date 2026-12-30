import { App } from "@capacitor/app";
import { useEffect, useRef } from "react";

type Handler = () => void;
// 打開中的抽屜、劇照；返回鍵先關最後打開的那個
const handlers: Handler[] = [];

/** active 時攔截 Android 返回鍵，例如先收合抽屜而不是離開 App */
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

/** 返回鍵的順序：關閉覆蓋的畫面，沒有就把 App 縮到背景 */
export function handleBackButton() {
  const handler = handlers.at(-1);
  if (handler) handler();
  else void App.minimizeApp();
}

export const listenBackButton = () =>
  App.addListener("backButton", handleBackButton);
