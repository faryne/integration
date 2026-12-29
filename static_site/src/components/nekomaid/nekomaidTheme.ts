import { alpha, createTheme } from "@mui/material/styles";
import type { ViewerTone } from "@/components/common/viewerTone.ts";

/** neko.maid.tw 的字體，跟 App 同一套圓體 */
export const nekomaidFontUrl =
  "https://fonts.googleapis.com/css2?family=Chiron+GoRound+TC:wght@400;500;700;900&display=swap";

/** 圖片後面的底色、推廣區塊的淡粉色 */
export const nekomaidSurface = { well: "#F5ECE9", soft: "#F9E1E8" } as const;

/** 作品頁看圖區的配色 */
export const nekomaidViewerTone: ViewerTone = {
  stage: "#17110E",
  accent: "#F2A7BB",
  accentText: "#F2A7BB",
};

const ink = "#33251D";
const paper = "#FFFFFF";
const divider = "#EADFDB";
const background = "#FBF6F5";

/**
 * neko.maid.tw 獨立站的主題，顏色跟 App（apps/nekomaid/android/src/theme.ts）一致。
 * faryne.dev/nekomaid 不套用，維持 MUI 預設外觀。
 * shape.borderRadius 是 10，所以既有的 borderRadius: 2 在這裡是 20px。
 */
export const nekomaidTheme = createTheme({
  palette: {
    primary: {
      main: "#B93A64",
      dark: "#9C2C52",
      light: nekomaidSurface.soft,
      contrastText: paper,
    },
    secondary: { main: "#F2A7BB", contrastText: ink },
    background: { default: background, paper },
    text: { primary: ink, secondary: "#75635A" },
    divider,
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily:
      "'Chiron GoRound TC', 'Noto Sans TC', 'PingFang TC', sans-serif",
    button: { fontWeight: 700, textTransform: "none" },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: 24,
          variants: [
            {
              props: { size: "medium" },
              style: { minHeight: 44, paddingInline: 20 },
            },
            {
              props: { variant: "outlined", color: "primary" },
              style: {
                backgroundColor: paper,
                borderColor: divider,
                "&:hover": {
                  backgroundColor: nekomaidSurface.soft,
                  borderColor: "#F2A7BB",
                },
              },
            },
          ],
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 500,
          variants: [
            {
              props: { size: "medium" },
              style: { borderRadius: 18, fontSize: 14, height: 36 },
            },
            {
              // 選中的篩選條件跟 App 一樣用深咖啡色，莓紅留給主要按鈕
              props: { variant: "filled", color: "primary" },
              style: {
                "&, &.MuiChip-clickable:hover, &.Mui-focusVisible": {
                  backgroundColor: ink,
                },
              },
            },
            {
              // 小標籤：來源網站
              props: { variant: "filled", color: "default", size: "small" },
              style: {
                backgroundColor: nekomaidSurface.soft,
                color: "#8F2A4B",
              },
            },
            {
              // 大標籤：可以點的 tag
              props: { variant: "filled", color: "default", size: "medium" },
              style: {
                backgroundColor: background,
                border: `1px solid ${divider}`,
                "&.MuiChip-clickable:hover, &.Mui-focusVisible": {
                  backgroundColor: nekomaidSurface.soft,
                },
              },
            },
            {
              // 動圖標籤
              props: { variant: "outlined", color: "secondary" },
              style: { backgroundColor: ink, borderColor: ink, color: paper },
            },
            {
              props: { variant: "outlined", color: "default" },
              style: { backgroundColor: paper, borderColor: divider },
            },
          ],
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: background,
          borderRadius: 24,
          "&.MuiInputBase-multiline": { borderRadius: 16 },
          "&:not(:hover, .Mui-focused, .Mui-error) .MuiOutlinedInput-notchedOutline":
            { borderColor: divider },
        },
        notchedOutline: { paddingInline: 12 },
        input: {
          paddingInline: 18,
          "&.MuiInputBase-inputMultiline": { paddingInline: 0 },
        },
      },
    },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 24 } } },
    MuiMenu: { styleOverrides: { paper: { borderRadius: 16 } } },
    MuiTooltip: {
      styleOverrides: { tooltip: { backgroundColor: alpha(ink, 0.92) } },
    },
  },
});
