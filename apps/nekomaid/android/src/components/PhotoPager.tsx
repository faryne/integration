import { Box } from "@mui/material";
import { type ReactNode, useEffect, useLayoutEffect, useRef } from "react";

import type { NekomaidPhoto } from "@/types/nekomaid.ts";
import type { ReadingMode } from "@app/lib/settings.ts";

/** 畫面中央落在哪一張 */
function centeredIndex(container: HTMLElement, mode: ReadingMode) {
  const horizontal = mode === "horizontal";
  const center = horizontal
    ? container.scrollLeft + container.clientWidth / 2
    : container.scrollTop + container.clientHeight / 2;
  const pages = Array.from(container.children) as HTMLElement[];
  const index = pages.findLastIndex(
    (page) => (horizontal ? page.offsetLeft : page.offsetTop) <= center,
  );
  return Math.max(0, index);
}

/**
 * 多張圖的捲動容器：左右翻頁一次停一張，直向則連續捲動。
 * index 由外面控制；從頁面總覽跳頁時會捲過去，使用者自己捲動時回報目前張數。
 */
export function PhotoPager({
  photos,
  index,
  mode,
  onIndexChange,
  renderPage,
}: {
  photos: NekomaidPhoto[];
  index: number;
  mode: ReadingMode;
  onIndexChange: (index: number) => void;
  renderPage: (photo: NekomaidPhoto, index: number) => ReactNode;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const horizontal = mode === "horizontal";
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

  return (
    <Box
      className="hide-scrollbar"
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
