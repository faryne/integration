import { useLayoutEffect, useRef, useState } from "react";

/** 元件可視寬度；第一次畫之前先用 initial */
export function useWidth(initial: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(initial);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      // 分頁藏起來時寬度是 0，不要跟著算
      if (entry.contentRect.width) setWidth(entry.contentRect.width);
    });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}
