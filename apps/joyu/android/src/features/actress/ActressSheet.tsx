import "./ActressSheet.css";

import { useState } from "react";

import { useAVActressSearch } from "@/apis/av/actress_search.ts";
import { useJoyuActressSummary } from "@/apis/av/joyu.ts";
import {
  formatActressBirth,
  formatActressMeasurements,
} from "@/helpers/avActressDisplay.ts";
import { actressRefOf, isActressName } from "@/helpers/avActressRef.ts";
import type { Actress } from "@/types/av.ts";

import { Icon } from "@app/components/Icon.tsx";
import { LoadMore } from "@app/components/LoadMore.tsx";
import { Lock } from "@app/components/Lock.tsx";
import { Pill } from "@app/components/Pill.tsx";
import { Portrait } from "@app/components/Portrait.tsx";
import { Tabs } from "@app/components/Tabs.tsx";
import { Shelf, Shelves } from "@app/features/shelf/Shelves.tsx";
import {
  type ActressSummary,
  actressKey,
  useFollow,
} from "@app/lib/follows.ts";
import { openActress, openActressByName } from "@app/lib/navigation.ts";
import { useInfiniteVideos, useVideos, worksOf } from "@app/lib/queries.ts";

/** 抽屜裡的女優頁；只有名字時先用名字找出是哪一位，找不到也照樣列出作品 */
export function ActressSheet({
  name,
  initial,
}: {
  name: string;
  initial?: ActressSummary;
}) {
  const found = useAVActressSearch({
    page: 1,
    ...(initial ? actressRefOf(initial) : { name }),
  });
  const actresses = found.data?.data?.data ?? [];
  const actress: ActressSummary | undefined = initial
    ? (actresses[0] ?? initial)
    : actresses.find((item) => isActressName(item, name));
  const [tab, setTab] = useState<"works" | "costars">("works");

  // 還不確定是哪一位之前先不查作品，免得查兩次
  const resolved = initial !== undefined || !found.isPending;
  const who = actress ?? { name };
  const summary = useJoyuActressSummary(
    worksOf(who) as { actress: string[] },
    resolved,
  ).data;

  return (
    <div className="actress-sheet">
      <Profile actress={actress} debut={summary?.first} name={name} />
      <Tabs
        onChange={setTab}
        options={[
          { value: "works", label: `作品 ${summary?.count ?? ""}` },
          {
            value: "costars",
            label: `共演女優 ${summary?.co_stars?.length ?? ""}`,
          },
        ]}
        value={tab}
      />
      {tab === "works"
        ? resolved && <Works who={who} years={summary?.years ?? []} />
        : summary?.co_stars?.map(({ name, count, actress }) => (
            <button
              className="person-row"
              key={name}
              onClick={() =>
                actress ? openActress(actress) : openActressByName(name)
              }
              type="button"
            >
              <Portrait
                className="portrait-m"
                name={name}
                photo={actress?.photo}
              />
              <span className="grow">{name}</span>
              <span className="mute">共演 {count} 部</span>
            </button>
          ))}
    </div>
  );
}

function Profile({
  name,
  actress,
  debut,
}: {
  name: string;
  actress?: ActressSummary;
  debut?: string;
}) {
  // 多數女優沒有完整資料，沒有的欄位就不顯示
  const facts = [
    ["生日", isFull(actress) && formatActressBirth(actress)],
    ["身高", actress?.height ? `${actress.height} cm` : ""],
    ["三圍", isFull(actress) && formatActressMeasurements(actress)],
    ["最早作品", debut?.slice(0, 4)],
  ].filter(([, value]) => value);
  return (
    <>
      <div className="actress-head">
        <Portrait className="portrait-l" name={name} photo={actress?.photo} />
        <div>
          <h1>{actress?.name ?? name}</h1>
          {actress?.kana && <p className="actress-kana">{actress.kana}</p>}
          {!!actress?.aliases?.length && (
            <p className="note">別名：{actress.aliases.join("、")}</p>
          )}
          {actress && <FollowButton actress={actress} />}
        </div>
      </div>
      {facts.length > 0 && (
        <dl className="actress-facts">
          {facts.map(([label, value]) => (
            <div key={String(label)}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  );
}

function FollowButton({ actress }: { actress: ActressSummary }) {
  const { following, locked, toggle } = useFollow({
    kind: "actress",
    value: actressKey(actress),
  });
  return (
    <button
      aria-disabled={locked}
      aria-pressed={following}
      className={`btn ${following ? "btn-line" : "btn-fill"}`}
      onClick={toggle}
      type="button"
    >
      <Icon filled={following} name="heart" size={20} />
      {following ? "追蹤中" : "追蹤"}
      {locked && <Lock />}
    </button>
  );
}

/** 有沒有完整的女優資料（主題名單、追蹤清單裡只有名字和照片） */
const isFull = (actress?: ActressSummary): actress is Actress =>
  actress?.birth_year !== undefined;

function Works({
  who,
  years,
}: {
  who: { name: string } & Partial<ActressSummary>;
  years: string[];
}) {
  const [year, setYear] = useState<string>();
  const works = worksOf(who);
  const upcoming = useVideos({
    ...works,
    release: "upcoming",
    sort: "soonest",
  });
  const query = useInfiniteVideos({
    ...works,
    ...(year && { year: Number(year) }),
  });
  const soon = upcoming.data?.data ?? [];
  const id = `actress/${who.domain}/${who.aid}/${who.name}`;
  return (
    <>
      {years.length > 1 && (
        <div className="scroll-x bleed">
          <Pill
            label="全部年份"
            onClick={() => setYear(undefined)}
            selected={!year}
          />
          {years.map((item) => (
            <Pill
              key={item}
              label={item}
              onClick={() => setYear(item)}
              selected={year === item}
            />
          ))}
        </div>
      )}
      {!year && soon.length > 0 && (
        <Shelf id={`${id}/soon`} label="即將發售" videos={soon} />
      )}
      <Shelves
        id={`${id}/${year}`}
        videos={query.videos}
        hasMore={query.hasNextPage}
      />
      <LoadMore query={query} />
      {query.isSuccess && query.videos.length === 0 && soon.length === 0 && (
        <p className="empty">還沒有作品資料</p>
      )}
    </>
  );
}
