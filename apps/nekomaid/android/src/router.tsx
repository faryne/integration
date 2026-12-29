import { createBrowserRouter } from "react-router-dom";

import { Layout } from "@app/components/Layout.tsx";
import { ArtworkPage } from "@app/pages/ArtworkPage.tsx";
import { CollectionPage } from "@app/pages/CollectionPage.tsx";
import { CopyrightClaimsPage } from "@app/pages/CopyrightClaimsPage.tsx";
import { ExplorePage } from "@app/pages/ExplorePage.tsx";
import { FavoritesPage } from "@app/pages/FavoritesPage.tsx";
import { ReaderPage } from "@app/pages/ReaderPage.tsx";
import { RetrievePage } from "@app/pages/RetrievePage.tsx";
import { SettingsPage } from "@app/pages/SettingsPage.tsx";

// 作品與畫師的路徑跟網站相同（helpers/nekomaid.ts 的 artworkPath 直接能用）
export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: "/", element: <ExplorePage /> },
      { path: "/favorites", element: <FavoritesPage /> },
      { path: "/favorites/:collectionId", element: <CollectionPage /> },
      { path: "/retrieve", element: <RetrievePage /> },
      { path: "/settings", element: <SettingsPage /> },
      { path: "/copyright-claim/:hash", element: <CopyrightClaimsPage /> },
      { path: "/:site/:authorId", element: <ExplorePage /> },
      { path: "/:site/:authorId/:artworkId", element: <ArtworkPage /> },
      { path: "/:site/:authorId/:artworkId/read", element: <ReaderPage /> },
    ],
  },
]);
