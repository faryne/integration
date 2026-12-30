import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "fyi.joyu.app",
  appName: "joyu",
  webDir: "dist",
  backgroundColor: "#FFFBFA",
  plugins: {
    SystemBars: {
      // 舊版 WebView 的 env(safe-area-inset-*) 不準，改用注入的 --safe-area-inset-* 變數（見 src/styles.css）
      insetsHandling: "css",
      style: "LIGHT",
    },
  },
};

export default config;
