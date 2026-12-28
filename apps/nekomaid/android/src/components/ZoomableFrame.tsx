import { Box } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { type ReactNode, useRef } from "react";

import { usePinchZoom } from "@app/lib/pinchZoom.ts";

/** 內容可以雙指縮放的外框；全螢幕的圖片與動圖共用 */
export function ZoomableFrame({
  children,
  onTap,
  sx,
}: {
  children: ReactNode;
  /** 要用 useCallback 包好，改變時會重設縮放狀態 */
  onTap: () => void;
  sx?: SxProps<Theme>;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  usePinchZoom(frameRef, contentRef, onTap);
  return (
    <Box ref={frameRef} sx={{ overflow: "hidden", ...sx }}>
      <Box ref={contentRef} sx={{ height: "100%", width: "100%" }}>
        {children}
      </Box>
    </Box>
  );
}
