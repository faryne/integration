import { Outlet, ScrollRestoration } from "react-router-dom";

import { CollectionSheet } from "@app/components/CollectionSheet.tsx";
import { SnackHost } from "@app/components/SnackHost.tsx";
import { UpdateSheet } from "@app/components/UpdateSheet.tsx";

/** 每個頁面共用的外層：捲動位置、選收藏集、更新提示、底部提示 */
export function Layout() {
  return (
    <>
      <Outlet />
      {/* 從作品頁返回列表時回到原本位置；列表資料留在快取裡，不用重抓 */}
      <ScrollRestoration />
      <CollectionSheet />
      <UpdateSheet />
      <SnackHost />
    </>
  );
}
