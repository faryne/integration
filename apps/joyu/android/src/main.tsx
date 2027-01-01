import "@app/styles.css";

import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "@app/App.tsx";
import { startAccount } from "@app/lib/account.ts";
import { listenBackButton } from "@app/lib/backButton.ts";
import { queryClient } from "@app/lib/queryClient.ts";
import { applyTheme } from "@app/lib/settings.ts";
import { flushOnPause } from "@app/lib/signals.ts";
import { listenUpdate } from "@app/lib/update.ts";

applyTheme();
void listenBackButton();
void startAccount();
void flushOnPause();
void listenUpdate();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
