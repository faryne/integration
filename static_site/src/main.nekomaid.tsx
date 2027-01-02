import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { installMaintenanceInterceptors } from "@/apis/maintenanceInterceptors.ts";
import { retryUnlessClientError } from "@/helpers/queryRetry.ts";
import { NekomaidApp } from "@/NekomaidApp.tsx";
import "@/i18n/nekomaid.ts";

// neko.maid.tw 的進入點（建置時由 vite-plugins/nekomaidEntry.ts 換上；本機用 nekomaid.localhost 開也是這個，見 main.dev.ts）。
// 不載入主站的登入（Firebase）：neko 帳號有自己的 session，見 apis/nekomaid/accountSession.ts。
installMaintenanceInterceptors();

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: retryUnlessClientError } },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <NekomaidApp />
    </QueryClientProvider>
  </StrictMode>,
);
