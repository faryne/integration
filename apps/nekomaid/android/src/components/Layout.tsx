import { Outlet, ScrollRestoration } from "react-router-dom";

import { SnackHost } from "@app/components/SnackHost.tsx";

/** 每個頁面共用的外層：捲動位置、底部提示 */
export function Layout() {
  return (
    <>
      <Outlet />
      {/* 從作品頁返回列表時回到原本位置；列表資料留在快取裡，不用重抓 */}
      <ScrollRestoration />
      <SnackHost />
    </>
  );
}
