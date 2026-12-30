import { useState } from "react";

import { Icon } from "@app/components/Icon.tsx";
import { Tabs } from "@app/components/Tabs.tsx";
import { Rack } from "@app/features/shelf/Rack.tsx";
import { uniqueVideos } from "@app/lib/calendar.ts";
import { listFollows, useFollows } from "@app/lib/follows.ts";
import { useFollowVideos, useVideos } from "@app/lib/queries.ts";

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
  const follows = listFollows(useFollows());
  const queries = useFollowVideos(follows, {});
  if (follows.length === 0)
    return <p className="rack-waiting">還沒有追蹤任何女優</p>;
  const videos = uniqueVideos(queries.flatMap(({ data }) => data?.data ?? []))
    .sort((a, b) => b.vod_date.localeCompare(a.vod_date))
    .slice(0, FOLLOWED_LIMIT);
  if (videos.length === 0)
    return (
      <p className="rack-waiting">
        {queries.some(({ isPending }) => isPending) ? "載入中" : "沒有新片"}
      </p>
    );
  return <Rack id="home/followed" label="追蹤的女優" videos={videos} />;
}
