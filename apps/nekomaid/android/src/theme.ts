import { createTheme } from "@mui/material/styles";

/** 看圖頁面的黑底 */
export const stageColor = "#17110E";

// 顏色與圓角照 mockup（https://claude.ai/artifact/EUMpUgkhDKnb5inkdCJVTm）
export const theme = createTheme({
  palette: {
    primary: { main: "#B93A64", light: "#F9E1E8", contrastText: "#FFFFFF" },
    secondary: { main: "#F2A7BB", contrastText: "#33251D" },
    background: { default: "#FBF6F5", paper: "#FFFFFF" },
    text: { primary: "#33251D", secondary: "#75635A" },
    divider: "#EADFDB",
  },
  typography: {
    fontFamily: "'Chiron GoRound TC', 'Noto Sans TC', sans-serif",
    button: { fontWeight: 700, textTransform: "none" },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { borderRadius: 24, minHeight: 48 } },
    },
    MuiIconButton: { styleOverrides: { root: { width: 48, height: 48 } } },
  },
});
