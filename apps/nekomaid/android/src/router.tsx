import { createBrowserRouter } from "react-router-dom";

import { Layout } from "@app/components/Layout.tsx";
import { ArtworkPage } from "@app/pages/ArtworkPage.tsx";
import {
  CopyrightClaimNewPage,
  CopyrightClaimsPage,
} from "@app/pages/CopyrightClaimPages.tsx";
import { ExplorePage } from "@app/pages/ExplorePage.tsx";
import { ReaderPage } from "@app/pages/ReaderPage.tsx";
import { RetrievePage } from "@app/pages/RetrievePage.tsx";
import { SettingsPage } from "@app/pages/SettingsPage.tsx";

// 作品與畫師的路徑跟網站相同（helpers/nekomaid.ts 的 artworkPath 直接能用）
export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: "/", element: <ExplorePage /> },
      { path: "/retrieve", element: <RetrievePage /> },
      { path: "/settings", element: <SettingsPage /> },
      { path: "/copyright-claim", element: <CopyrightClaimsPage /> },
      { path: "/copyright-claim/new", element: <CopyrightClaimNewPage /> },
      { path: "/copyright-claim/:hash", element: <CopyrightClaimsPage /> },
      { path: "/:site/:authorId", element: <ExplorePage /> },
      { path: "/:site/:authorId/:artworkId", element: <ArtworkPage /> },
      { path: "/:site/:authorId/:artworkId/read", element: <ReaderPage /> },
    ],
  },
]);
