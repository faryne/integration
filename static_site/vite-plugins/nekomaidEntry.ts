import type { Plugin } from "vite";

import { nekomaidFontUrls } from "../src/data/nekomaidFonts.ts";

const mainEntry = "/src/main.tsx";
const nekomaidEntry = "/src/main.nekomaid.tsx";
/** 列表與作品頁，進站幾乎都會用到 */
const pageModule = "/src/pages/nekomaid/index.tsx";

/** 本機開發的 dev server 不分站，改用 main.dev.ts 依網域選進入點 */
export const nekomaidDevPlugin: Plugin = {
  name: "nekomaid-dev",
  apply: "serve",
  transformIndexHtml: {
    order: "pre",
    handler: (html) => html.replace(mainEntry, "/src/main.dev.ts"),
  },
};

/**
 * neko.maid.tw 的 build（VITE_SITE=nekomaid）：換成只含 neko 頁面的進入點，
 * 並在 HTML 先把頁面程式、字體、首頁的作品資料排進下載，不用等主程式跑完才開始。
 */
export function nekomaidEntryPlugin(
  site: string | undefined,
  apiBase: string | undefined,
): Plugin[] {
  if (site !== "nekomaid") {
    return [];
  }
  return [
    {
      name: "nekomaid-entry",
      apply: "build",
      transformIndexHtml: {
        order: "pre",
        handler(html) {
          if (!html.includes(mainEntry)) {
            throw new Error(`index.html 找不到 ${mainEntry}`);
          }
          return html.replace(mainEntry, nekomaidEntry);
        },
      },
    },
    {
      name: "nekomaid-preload",
      apply: "build",
      transformIndexHtml: {
        order: "post",
        handler(html, { bundle }) {
          const page = Object.values(bundle ?? {}).find(
            (output) =>
              output.type === "chunk" &&
              output.facadeModuleId?.endsWith(pageModule),
          );
          if (page?.type !== "chunk") {
            throw new Error(`找不到 ${pageModule} 的 chunk`);
          }
          return [
            {
              tag: "link",
              attrs: {
                rel: "preconnect",
                href: "https://fonts.gstatic.com",
                crossorigin: true,
              },
              injectTo: "head-prepend",
            },
            ...nekomaidFontUrls.map((href) => ({
              tag: "link",
              attrs: { rel: "preload", as: "style", href },
              injectTo: "head" as const,
            })),
            ...[page.fileName, ...page.imports]
              // 主程式與它用到的檔案，Vite 已經寫進 HTML
              .filter((fileName) => !html.includes(`/${fileName}"`))
              .map((fileName) => ({
                tag: "link",
                attrs: {
                  rel: "modulepreload",
                  crossorigin: true,
                  href: `/${fileName}`,
                },
                injectTo: "head" as const,
              })),
            // 只有沒帶條件的首頁知道要打哪個網址；跟 fetchNekomaidSearch 的請求一致，瀏覽器會直接沿用
            ...(apiBase
              ? [
                  {
                    tag: "script",
                    children: `if(location.pathname==="/"&&!location.search){var l=document.createElement("link");l.rel="preload";l.as="fetch";l.crossOrigin="anonymous";l.href=${JSON.stringify(`${apiBase}/nekomaid`)};document.head.appendChild(l)}`,
                    injectTo: "head-prepend" as const,
                  },
                ]
              : []),
          ];
        },
      },
    },
  ];
}
