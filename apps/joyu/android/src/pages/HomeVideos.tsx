import { useState } from "react";

import { Icon } from "@app/components/Icon.tsx";
import { LoginEmpty } from "@app/components/LoginPrompt.tsx";
import { Tabs } from "@app/components/Tabs.tsx";
import { Rack } from "@app/features/shelf/Rack.tsx";
import { useAccount } from "@app/lib/account.ts";
import { uniqueVideos } from "@app/lib/calendar.ts";
import { FEED_DAYS, useFollowFeed } from "@app/lib/follows.ts";
import { useVideos } from "@app/lib/queries.ts";

/** 首頁的追蹤片架只放最新的幾部 */
const FOLLOWED_LIMIT = 24;

/** 首頁的影片片架：新上架，或追蹤的女優的新片 */
export function HomeVideos({ onMore }: { onMore: () => void }) {
  const [tab, setTab] = useState<"new" | "followed">("new");
  return (
    <section>
      <div className="section-head">
        <h2>影片</h2>
        <button className="btn-text" onClick={onMore} type="button">
          全部影片
          <Icon name="arrow" size={17} />
        </button>
      </div>
      <Tabs
        onChange={setTab}
        options={[
          { value: "new", label: "新上架" },
          { value: "followed", label: "追蹤的女優" },
        ]}
        value={tab}
      />
      <div className="home-rack">
        {tab === "new" ? <NewVideos /> : <FollowedVideos />}
      </div>
    </section>
  );
}

function NewVideos() {
  const query = useVideos({});
  const videos = query.data?.data ?? [];
  if (videos.length === 0)
    return (
      <p className="rack-waiting">{query.isError ? "載入失敗" : "載入中"}</p>
    );
  return <Rack id="home/new" label="新上架" videos={videos} />;
}

function FollowedVideos() {
  const account = useAccount();
  const { data, isError } = useFollowFeed();
  if (account === null)
    return (
      <LoginEmpty
        note="她們的新片會排在這裡。"
        title="登入後才能看追蹤的女優"
      />
    );
  if (!data)
    return <p className="rack-waiting">{isError ? "載入失敗" : "載入中"}</p>;
  const actresses = [...data.sections, ...data.quiet].filter(
    ({ kind }) => kind === "actress",
  );
  if (actresses.length === 0)
    return <p className="rack-waiting">還沒有追蹤任何女優</p>;
  const videos = uniqueVideos(
    data.sections
      .filter(({ kind }) => kind === "actress")
      .flatMap(({ videos }) => videos),
  )
    .sort((a, b) => b.vod_date.localeCompare(a.vod_date))
    .slice(0, FOLLOWED_LIMIT);
  if (videos.length === 0)
    return <p className="rack-waiting">最近 {FEED_DAYS} 天沒有新片</p>;
  return <Rack id="home/followed" label="追蹤的女優" videos={videos} />;
}
