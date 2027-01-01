import "@app/styles.css";

import { CssBaseline, ThemeProvider } from "@mui/material";
import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router-dom";

import { listenAppLinks } from "@app/lib/appLinks.ts";
import { listenBackButton } from "@app/lib/backButton.ts";
import { queryClient } from "@app/lib/queryClient.ts";
import { handleRetrieveText } from "@app/lib/retrieve.ts";
import { loadRecords } from "@app/lib/retrieveHistory.ts";
import { listenSharedText } from "@app/lib/shareText.ts";
import { listenUpdate } from "@app/lib/update.ts";
import { router } from "@app/router.tsx";
import { theme } from "@app/theme.ts";

void listenBackButton(() => void router.navigate(-1));
// 從其他 App 分享作品過來：先切到抓圖分頁，再開始抓（本站的作品則直接打開）
listenSharedText((text) => {
  void router.navigate("/retrieve");
  handleRetrieveText(text, router.navigate);
});
void listenAppLinks((path) => void router.navigate(path));
void loadRecords();
listenUpdate();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
);
