import { type ComponentType, useEffect, useState } from "react";

import { AgeGate } from "@app/components/AgeGate.tsx";
import { LoginPrompt } from "@app/components/LoginPrompt.tsx";
import { SnackHost } from "@app/components/SnackHost.tsx";
import { TabBar } from "@app/components/TabBar.tsx";
import { UpdatePrompt } from "@app/components/UpdatePrompt.tsx";
import { SheetHost } from "@app/features/sheet/Sheet.tsx";
import { useBackHandler } from "@app/lib/backButton.ts";
import { goTab, type Tab, useTab } from "@app/lib/navigation.ts";
import { HomePage } from "@app/pages/HomePage.tsx";
import { MePage } from "@app/pages/MePage.tsx";
import { SearchPage } from "@app/pages/SearchPage.tsx";
import { SoonPage } from "@app/pages/SoonPage.tsx";
import { SwipePage } from "@app/pages/SwipePage.tsx";

const pages: Record<Tab, ComponentType> = {
  home: HomePage,
  swipe: SwipePage,
  soon: SoonPage,
  search: SearchPage,
  me: MePage,
};

export function App() {
  return (
    <div className="app">
      <AgeGate>
        <Pages />
        <TabBar />
        <SheetHost />
        <LoginPrompt />
        <UpdatePrompt />
      </AgeGate>
      <SnackHost />
    </div>
  );
}

/** 去過的分頁留著只是藏起來，切回來時捲動位置與輸入的內容都還在 */
function Pages() {
  const tab = useTab();
  const [visited, setVisited] = useState<Tab[]>([tab]);
  useEffect(() => {
    setVisited((tabs) => (tabs.includes(tab) ? tabs : [...tabs, tab]));
  }, [tab]);
  // 不在首頁時，返回鍵先回首頁
  useBackHandler(tab !== "home", () => goTab("home"));
  return visited.map((name) => {
    const Page = pages[name];
    return (
      <main className="page" hidden={name !== tab} key={name}>
        <Page />
      </main>
    );
  });
}
