import "./MePage.css";

import { feedKey } from "@/apis/av/joyu_me.ts";
import { listsKey } from "@/apis/av/joyu_marks.ts";

import { PullToRefresh } from "@app/components/PullToRefresh.tsx";
import { Tabs } from "@app/components/Tabs.tsx";
import { ShelfList } from "@app/features/lists/ShelfList.tsx";
import { FollowList } from "@app/features/me/FollowList.tsx";
import { Settings } from "@app/features/me/Settings.tsx";
import { useAccount } from "@app/lib/account.ts";
import { setMeTab, useMeTab } from "@app/lib/navigation.ts";
import { refreshQueries } from "@app/lib/refresh.ts";

export function MePage() {
  const tab = useMeTab();
  const uid = useAccount()?.uid;
  const refresh = () =>
    tab === "marks"
      ? refreshQueries({ queryKey: listsKey(uid) })
      : refreshQueries(
          { queryKey: feedKey(uid) },
          { queryKey: ["app/videos"] },
        );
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
      {tab === "settings" ? (
        <div className="scroll me-body">
          <Settings />
        </div>
      ) : (
        <PullToRefresh className="me-body" key={tab} onRefresh={refresh}>
          {tab === "marks" ? <ShelfList /> : <FollowList />}
        </PullToRefresh>
      )}
    </>
  );
}
