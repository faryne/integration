import { Link } from "@mui/material";

import preview from "@/assets/nekomaid/tool-userscript.webp";
import { nekomaidUserscriptUrl } from "@/helpers/nekomaid.ts";
import { ToolPanel } from "./ToolPanel.tsx";

const steps = [
  {
    title: "安裝 Tampermonkey",
    description: (
      <>
        在瀏覽器安裝
        <Link
          href="https://www.tampermonkey.net/"
          rel="noopener noreferrer"
          target="_blank"
        >
          這個擴充功能
        </Link>
        ，已經有的話跳過。
      </>
    ),
  },
  {
    title: "安裝 userscript",
    description: "按上面的按鈕，在 Tampermonkey 的畫面按「安裝」。",
  },
  {
    title: "打開作品頁",
    description: "左下角會出現抓圖按鈕，按一下就會抓圖。",
  },
];

/** 瀏覽器 userscript 的安裝；原始檔是 static_site/public/nekomaid.user.js */
export function UserscriptPanel() {
  return (
    <ToolPanel
      action="安裝 userscript"
      description="在 Pixiv、Niconico 靜畫與 TINAMI 的作品頁加上抓圖按鈕，不用複製網址。"
      href={nekomaidUserscriptUrl}
      image={preview}
      imageAlt="作品頁左下角的抓圖按鈕"
      requirement="需要 Tampermonkey"
      steps={steps}
    />
  );
}
