import "@app/styles.css";

import { CssBaseline, ThemeProvider } from "@mui/material";
import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router-dom";

import { listenBackButton } from "@app/lib/backButton.ts";
import { watchNetwork } from "@app/lib/network.ts";
import { queryClient } from "@app/lib/queryClient.ts";
import { router } from "@app/router.tsx";
import { theme } from "@app/theme.ts";

void watchNetwork();
void listenBackButton(() => void router.navigate(-1));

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
