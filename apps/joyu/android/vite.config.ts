import path from "node:path";
import react from "@vitejs/plugin-react";
import { normalizePath, type Plugin } from "vite";
import { defineConfig } from "vitest/config";

import packageJson from "./package.json" with { type: "json" };

// 網站前端（static_site）的原始碼：API hook、型別與 helper 直接共用，不複製。
// "@/" 留給 static_site（它的檔案內部本來就用 "@/"），App 自己的程式用 "@app/"。
const webSrc = path.resolve(import.meta.dirname, "../../../static_site/src");
const appSrc = path.resolve(import.meta.dirname, "./src");

// static_site 的檔案 import 第三方套件時，一律改從 App 的 node_modules 解析，避免出現兩份 React；
// 做法跟 SteamLoom Writer 相同（見 apps/steamloom/writer/frontend/vite.config.ts）。
function resolveSharedDepsFromApp(): Plugin {
  const webSrcPrefix = `${normalizePath(webSrc)}/`;
  return {
    name: "resolve-shared-deps-from-app",
    enforce: "pre",
    async resolveId(source, importer, options) {
      const isBare = !/^[./\0]/.test(source) && !source.startsWith("@/");
      if (
        !isBare ||
        !importer ||
        !normalizePath(importer).startsWith(webSrcPrefix)
      )
        return null;
      const resolved = await this.resolve(
        source,
        path.join(appSrc, "main.tsx"),
        { ...options, skipSelf: true },
      );
      // 不能回 null：Vite 會退回 static_site/node_modules，本機編得過、CI 卻失敗
      if (!resolved)
        this.error(
          `${path.relative(webSrc, importer)} 用到 ${source}，App 沒有安裝；請裝跟網站相同的版本`,
        );
      return resolved;
    },
  };
}

export default defineConfig({
  plugins: [resolveSharedDepsFromApp(), react()],
  define: { __APP_VERSION__: JSON.stringify(packageJson.version) },
  resolve: { alias: { "@app": appSrc, "@": webSrc } },
  server: {
    // 正式站的 CORS 不放行 http://localhost:5173；.env.development 把 API 指到 /api，由這裡轉過去
    proxy: { "/api": { target: "https://neko.maid.tw", changeOrigin: true } },
    // 允許 dev server 讀取 static_site 的檔案
    fs: { allow: [path.resolve(import.meta.dirname, "../../..")] },
  },
});
