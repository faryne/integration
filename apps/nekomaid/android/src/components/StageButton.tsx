import { IconButton } from "@mui/material";
import type { ReactNode } from "react";

/** 疊在圖片上的圓形按鈕；半透明深色底，圖片再亮也看得到 */
export function StageButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <IconButton
      aria-label={label}
      onClick={onClick}
      sx={{
        bgcolor: "rgba(23, 17, 14, 0.6)",
        color: "#fff",
        "&:hover": { bgcolor: "rgba(23, 17, 14, 0.75)" },
      }}
    >
      {children}
    </IconButton>
  );
}
