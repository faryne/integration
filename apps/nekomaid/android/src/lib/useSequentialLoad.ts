import { useState } from "react";

// 一次載兩張：比一張一張快，又不會同時下載一堆原圖
const concurrency = 2;

/** 依序載入一串圖片：前面的載完（或失敗）才輪到後面的。用網址記錄，簽名網址換新後會重新載入 */
export function useSequentialLoad(urls: string[]) {
  const [settled, setSettled] = useState<
    ReadonlyMap<string, "loaded" | "failed">
  >(new Map());
  const loading = new Set(
    urls.filter((url) => !settled.has(url)).slice(0, concurrency),
  );
  return {
    statusOf: (url: string) =>
      settled.get(url) ?? (loading.has(url) ? "loading" : "waiting"),
    settle: (url: string, result: "loaded" | "failed") =>
      setSettled((prev) => new Map(prev).set(url, result)),
  };
}
