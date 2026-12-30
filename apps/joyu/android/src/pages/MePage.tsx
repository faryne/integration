import "./MePage.css";

import { useState } from "react";

import { Tabs } from "@app/components/Tabs.tsx";
import { FollowList } from "@app/features/me/FollowList.tsx";
import { MarkList } from "@app/features/me/MarkList.tsx";
import { Settings } from "@app/features/me/Settings.tsx";

export function MePage() {
  const [tab, setTab] = useState<"follows" | "marks" | "settings">("marks");
  return (
    <>
      <header className="me-head">
        <h1 className="page-title">我的</h1>
        <Tabs
          onChange={setTab}
          options={[
            { value: "marks", label: "片單" },
            { value: "follows", label: "追蹤" },
            { value: "settings", label: "設定" },
          ]}
          value={tab}
        />
      </header>
      <div className="scroll me-body">
        {tab === "marks" && <MarkList />}
        {tab === "follows" && <FollowList />}
        {tab === "settings" && <Settings />}
      </div>
    </>
  );
}
