import "./MePage.css";

import { Tabs } from "@app/components/Tabs.tsx";
import { ShelfList } from "@app/features/lists/ShelfList.tsx";
import { FollowList } from "@app/features/me/FollowList.tsx";
import { Settings } from "@app/features/me/Settings.tsx";
import { setMeTab, useMeTab } from "@app/lib/navigation.ts";

export function MePage() {
  const tab = useMeTab();
  return (
    <>
      <header className="me-head">
        <h1 className="page-title">我的</h1>
        <Tabs
          onChange={setMeTab}
          options={[
            { value: "marks", label: "片單" },
            { value: "follows", label: "追蹤" },
            { value: "settings", label: "設定" },
          ]}
          value={tab}
        />
      </header>
      <div className="scroll me-body">
        {tab === "marks" && <ShelfList />}
        {tab === "follows" && <FollowList />}
        {tab === "settings" && <Settings />}
      </div>
    </>
  );
}
