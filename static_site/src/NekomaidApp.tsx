import { Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";

import { useMaintenanceState } from "@/apis/maintenanceStore.ts";
import { AnalyticsTracker } from "@/components/common/AnalyticsTracker.tsx";
import { LoadingFallback } from "@/components/common/LoadingFallback.tsx";
import { MaintenancePage } from "@/components/common/MaintenancePage.tsx";
import { NekomaidLayout } from "@/layouts/NekomaidLayout.tsx";
import { nekomaidPageRoutes } from "@/routes/nekomaidRoutes.tsx";

/** neko.maid.tw 正式建置用的 App：只有 neko 的頁面，不含其他站 */
export function NekomaidApp() {
  const maintenance = useMaintenanceState();
  if (maintenance.active) {
    return <MaintenancePage retryAt={maintenance.retryAt} />;
  }

  return (
    <BrowserRouter>
      <AnalyticsTracker />
      <Suspense fallback={<LoadingFallback />}>
        <Routes>
          <Route element={<NekomaidLayout />} path="">
            {nekomaidPageRoutes}
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
