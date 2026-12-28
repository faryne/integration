import { Box } from "@mui/material";
import { type ReactNode, useEffect, useLayoutEffect, useRef } from "react";

import type { NekomaidPhoto } from "@/types/nekomaid.ts";
import type { ReadingMode } from "@app/lib/settings.ts";
import { useVolumeKeys } from "@app/lib/volumeKeys.ts";

/** 畫面中央落在哪一張 */
function centeredIndex(container: HTMLElement, mode: ReadingMode) {
  const centerX = container.scrollLeft + container.clientWidth / 2;
  const centerY = container.scrollTop + container.clientHeight / 2;
  const reached = {
    ltr: (page: HTMLElement) => page.offsetLeft <= centerX,
    // 右開時後面的頁往左排，座標是負的，所以比右緣
    rtl: (page: HTMLElement) => page.offsetLeft + page.offsetWidth >= centerX,
    vertical: (page: HTMLElement) => page.offsetTop <= centerY,
  }[mode];
  const pages = Array.from(container.children) as HTMLElement[];
  return Math.max(0, pages.findLastIndex(reached));
}

/**
 * 多張圖的捲動容器：左右翻頁一次停一張，直向則連續捲動。
 * index 由外面控制；從頁面總覽跳頁時會捲過去，使用者自己捲動時回報目前張數。
 */
export function PhotoPager({
  photos,
  index,
  mode,
  volumeKeys = false,
  onIndexChange,
  renderPage,
}: {
  photos: NekomaidPhoto[];
  index: number;
  mode: ReadingMode;
  /** 用音量鍵翻頁；直向時一次捲一個畫面 */
  volumeKeys?: boolean;
  onIndexChange: (index: number) => void;
  renderPage: (photo: NekomaidPhoto, index: number) => ReactNode;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const horizontal = mode !== "vertical";
  const indexRef = useRef(index);
  useEffect(() => {
    indexRef.current = index;
  });

  useLayoutEffect(() => {
    const container = containerRef.current;
    const page = container?.children[index] as HTMLElement | undefined;
    // 使用者正在捲動時 index 已經等於畫面上的那張，不要再拉回去
    if (!container || !page || centeredIndex(container, mode) === index) return;
    container.scrollTo(
      horizontal ? { left: page.offsetLeft } : { top: page.offsetTop },
    );
  }, [horizontal, index, mode]);

  useVolumeKeys(volumeKeys, (step) => {
    const container = containerRef.current;
    if (!container) return;
    if (!horizontal) {
      // 留一點重疊，接得上剛才看到的地方
      const top = step * container.clientHeight * 0.9;
      container.scrollBy({ behavior: "smooth", top });
      return;
    }
    const next = indexRef.current + step;
    if (next >= 0 && next < photos.length) onIndexChange(next);
  });

  return (
    <Box
      className="hide-scrollbar"
      // 右開交給瀏覽器的 rtl 排版，頁面順序與捲動方向一起反過來
      dir={mode === "rtl" ? "rtl" : "ltr"}
      onScroll={(event) => {
        const next = centeredIndex(event.currentTarget, mode);
        if (next !== indexRef.current) onIndexChange(next);
      }}
      // 換閱讀方向時重建容器，捲動位置從目前這張重新計算
      key={mode}
      ref={containerRef}
      sx={{
        display: "flex",
        flexDirection: horizontal ? "row" : "column",
        height: "100%",
        overflowX: horizontal ? "auto" : "hidden",
        overflowY: horizontal ? "hidden" : "auto",
        overscrollBehavior: "contain",
        position: "relative",
        scrollSnapType: horizontal ? "x mandatory" : "none",
        "& > *": {
          flex: "none",
          scrollSnapAlign: "start",
          scrollSnapStop: "always",
        },
      }}
    >
      {photos.map(renderPage)}
    </Box>
  );
}
