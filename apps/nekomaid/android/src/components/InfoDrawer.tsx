import { Box, ButtonBase } from "@mui/material";
import {
  type PointerEvent,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { useBackHandler } from "@app/lib/backButton.ts";

const dragThreshold = 8;

/**
 * 作品頁底部的資訊抽屜：收合時只露出 header，往上拉或點把手展開。
 * 收合高度量 header 的實際高度，標題換行時也不會被切掉。
 */
export function InfoDrawer({
  open,
  onOpenChange,
  header,
  children,
  accessory,
  footer,
  stage,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  header: ReactNode;
  children: ReactNode;
  /** 跟著抽屜移動、浮在上緣的東西（張數、動圖播放列） */
  accessory?: ReactNode;
  /** 固定在底部、收合時也能按的按鈕 */
  footer: ReactNode;
  /** 抽屜後面的圖片；會避開收合的抽屜，展開時往上移到露出的範圍中間 */
  stage: ReactNode;
}) {
  const [drag, setDrag] = useState<number | null>(null);
  const [heights, setHeights] = useState({ header: 0, body: 0, footer: 0 });
  const headerRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<number | null>(null);
  const draggedRef = useRef(false);
  useBackHandler(open, () => onOpenChange(false));

  useLayoutEffect(() => {
    const measure = () =>
      setHeights({
        header: headerRef.current?.offsetHeight ?? 0,
        body: bodyRef.current?.offsetHeight ?? 0,
        footer: footerRef.current?.offsetHeight ?? 0,
      });
    const observer = new ResizeObserver(measure);
    for (const ref of [headerRef, bodyRef, footerRef])
      if (ref.current) observer.observe(ref.current);
    measure();
    return () => observer.disconnect();
  }, []);

  // hidden：抽屜本體目前藏在底部按鈕後面的高度，0 是完全展開
  const hidden = Math.min(
    heights.body,
    Math.max(0, (open ? 0 : heights.body) + (drag ?? 0)),
  );
  const collapsedHeight = heights.header + heights.footer;
  const transition = drag === null ? "transform 240ms ease" : "none";

  const handleMove = (event: PointerEvent<HTMLDivElement>) => {
    if (startRef.current === null) return;
    const moved = event.clientY - startRef.current;
    if (drag === null && Math.abs(moved) < dragThreshold) return;
    if (drag === null) {
      // 移動夠遠才算拖曳；太早 capture 會讓 header 裡的連結點不到
      event.currentTarget.setPointerCapture(event.pointerId);
      draggedRef.current = true;
    }
    setDrag(moved);
  };
  const handleEnd = () => {
    startRef.current = null;
    if (drag !== null) onOpenChange(drag < 0);
    setDrag(null);
  };

  return (
    <Box sx={{ height: "100dvh", overflow: "hidden", position: "relative" }}>
      <Box
        sx={{
          bottom: collapsedHeight - 20,
          left: 0,
          position: "absolute",
          right: 0,
          top: 0,
        }}
        style={{
          transform: `translateY(${-(heights.body - hidden) / 2}px)`,
          transition,
        }}
      >
        {stage}
      </Box>
      <Box
        sx={{ bottom: 0, left: 0, position: "absolute", right: 0 }}
        style={{ transform: `translateY(${hidden}px)`, transition }}
      >
        <Box sx={{ bottom: "100%", left: 0, position: "absolute", right: 0 }}>
          {accessory}
        </Box>
        <Box
          sx={{
            bgcolor: "background.default",
            borderRadius: "28px 28px 0 0",
          }}
        >
          <Box
            onClickCapture={(event) => {
              // 拖曳放開時瀏覽器會補一個 click，不要因此點進畫師頁或又切換一次
              if (!draggedRef.current) return;
              draggedRef.current = false;
              event.preventDefault();
              event.stopPropagation();
            }}
            onPointerCancel={handleEnd}
            onPointerDown={(event) => {
              startRef.current = event.clientY;
              draggedRef.current = false;
            }}
            onPointerMove={handleMove}
            onPointerUp={handleEnd}
            ref={headerRef}
            sx={{ touchAction: "none" }}
          >
            <ButtonBase
              aria-expanded={open}
              aria-label={open ? "收合作品資訊" : "展開作品資訊"}
              onClick={() => onOpenChange(!open)}
              sx={{
                alignItems: "flex-start",
                borderRadius: "28px 28px 0 0",
                height: 36,
                pt: 1.25,
                width: "100%",
              }}
            >
              <Box
                sx={{
                  bgcolor: "#CDBDB6",
                  borderRadius: 1,
                  height: 5,
                  width: 40,
                }}
              />
            </ButtonBase>
            {header}
          </Box>
          <Box
            // 收合時內容在畫面外，不能被 TalkBack 或鍵盤選到
            inert={!open && drag === null}
            ref={bodyRef}
            sx={{
              maxHeight: "48dvh",
              overflowY: "auto",
              overscrollBehavior: "contain",
            }}
          >
            {children}
          </Box>
          <Box sx={{ height: heights.footer }} />
        </Box>
      </Box>
      <Box
        ref={footerRef}
        sx={{
          bgcolor: "background.paper",
          borderTop: 1,
          borderColor: "divider",
          bottom: 0,
          left: 0,
          pb: "var(--safe-bottom)",
          position: "absolute",
          right: 0,
        }}
      >
        {footer}
      </Box>
    </Box>
  );
}
