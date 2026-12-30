import "./TabBar.css";

import { Icon, type IconName } from "@app/components/Icon.tsx";
import { goTab, type Tab, useTab } from "@app/lib/navigation.ts";

const tabs: { tab: Tab; label: string; icon: IconName }[] = [
  { tab: "home", label: "首頁", icon: "home" },
  { tab: "swipe", label: "找配菜", icon: "bowl" },
  { tab: "soon", label: "即將發售", icon: "calendar" },
  { tab: "search", label: "搜尋", icon: "search" },
  { tab: "me", label: "我的", icon: "person" },
];

export function TabBar() {
  const current = useTab();
  return (
    <nav aria-label="主要分頁" className="tab-bar">
      {tabs.map(({ tab, label, icon }) => (
        <button
          aria-current={tab === current ? "page" : undefined}
          key={tab}
          onClick={() => goTab(tab)}
          type="button"
        >
          <Icon name={icon} />
          {label}
        </button>
      ))}
    </nav>
  );
}
