import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

export interface ReaderBookmarkTarget {
  lineIndex: number;
  // 書籤綁的不是最新版本時才有：要先切到那個歷史版本，行號才對得上
  versionId?: number;
}

// 等那一行出現在畫面上的上限（以 animation frame 計，約 3 秒）；超過就照樣交出去，
// 讓閱讀頁原本的流程自己決定（找不到那一行就只是不捲動）。
const maxWaitFrames = 180;

// 書籤總覽的「前往」會在章節網址後面帶 ?line=行號（必要時再帶 &v=版本 id）。
// 進到閱讀頁、章節（itemId）載入後，等那一行真的出現在畫面上，就交給閱讀頁原本
// 「跳到書籤」的流程，然後把這兩個參數從網址拿掉——重新整理或把網址分享出去時不會再跳一次。
//
// 回傳「這一篇是帶著書籤目標進來的」：閱讀頁要拿它跳過「回到上次讀到的位置」，
// 不然兩邊會搶捲動，讀者被拉回舊位置而不是書籤那一行。參數清掉之後這個值仍然要成立，
// 所以另外記下處理過的是哪一篇。
//
// 這段邏輯獨立成檔，Reader.tsx 只留串接。
export function useReaderBookmarkTarget(
  itemId: string | undefined,
  onTarget: (target: ReaderBookmarkTarget) => void,
) {
  const [searchParams, setSearchParams] = useSearchParams();
  const line = searchParams.get("line");
  const version = searchParams.get("v");
  const [handledItemId, setHandledItemId] = useState<string>();
  // onTarget 與 setSearchParams 每次 render 都可能是新的函式；放 ref，不列進下面的依賴，
  // 不然閱讀頁一重繪（捲動、載入進度…）等待的迴圈就被取消重來，永遠等不完
  const latest = useRef({ onTarget, setSearchParams });
  useEffect(() => {
    latest.current = { onTarget, setSearchParams };
  });

  useEffect(() => {
    const lineIndex = Number(line);
    if (!itemId || line === null || !Number.isInteger(lineIndex) || lineIndex < 0) {
      return;
    }
    let frames = 0;
    let frame = requestAnimationFrame(function wait() {
      if (
        !document.getElementById(`bookmark-line-${lineIndex}`) &&
        frames++ < maxWaitFrames
      ) {
        frame = requestAnimationFrame(wait);
        return;
      }
      setHandledItemId(itemId);
      latest.current.onTarget({
        lineIndex,
        versionId: version ? Number(version) : undefined,
      });
      latest.current.setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          next.delete("line");
          next.delete("v");
          return next;
        },
        { replace: true },
      );
    });
    return () => cancelAnimationFrame(frame);
  }, [itemId, line, version]);

  return line !== null || (itemId !== undefined && handledItemId === itemId);
}
