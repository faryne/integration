import "./SoonPage.css";

import { useState } from "react";

import { upcomingKey } from "@/apis/av/joyu_me.ts";
import { useUpcomingDates } from "@/apis/av/upcoming.ts";
import type { Video } from "@/types/av.ts";

import { LoadMore } from "@app/components/LoadMore.tsx";
import { Lock } from "@app/components/Lock.tsx";
import { PullToRefresh } from "@app/components/PullToRefresh.tsx";
import { useAccount } from "@app/lib/account.ts";
import {
  buildCalendar,
  type CalendarDay,
  countByDate,
  isoDate,
  longDate,
  nextDate,
  weekdays,
} from "@app/lib/calendar.ts";
import { askLogin } from "@app/lib/loginGate.ts";
import { useFollowUpcoming, useInfiniteVideos } from "@app/lib/queries.ts";
import { refreshList, refreshQueries } from "@app/lib/refresh.ts";

import { SoonRow } from "./SoonRow.tsx";

/** 後端只抓未來 30 天的預約作品 */
const DAYS = 30;

export function SoonPage() {
  const account = useAccount();
  const [followedPicked, setFollowedOnly] = useState(false);
  // 登出後回到全部
  const followedOnly = followedPicked && Boolean(account);
  const [picked, setPicked] = useState<string>();
  const [expanded, setExpanded] = useState(true);
  const dates = useUpcomingDates({});
  const upcoming = useFollowUpcoming(account?.uid, followedOnly);
  const followed = upcoming.data ?? [];

  const counts = followedOnly ? countByDate(followed) : (dates.data ?? []);
  const { isPending: loading } = followedOnly ? upcoming : dates;
  const days = buildCalendar(counts);
  const withVideos = days.filter(({ count }) => count > 0);
  // 選的那天在目前條件下沒有片，就跳到最近有片的一天
  const date = (withVideos.find((day) => day.date === picked) ?? withVideos[0])
    ?.date;
  const week = Math.floor(
    Math.max(
      0,
      days.findIndex((day) => day.date === date),
    ) / 7,
  );
  const toggleFollowed = () => {
    if (account === null) askLogin("只看我追蹤的");
    else setFollowedOnly(!followedOnly);
  };
  const refresh = () =>
    Promise.all([
      refreshQueries(
        { queryKey: [{}, "av/upcoming/dates"] },
        { queryKey: upcomingKey(account?.uid) },
      ),
      // 用日期比對，才不會動到搜尋頁的列表
      date &&
        refreshList({
          queryKey: ["app/videos/infinite", { start_date: date }],
        }),
    ]);
  const total = withVideos.reduce((sum, { count }) => sum + count, 0);

  return (
    <>
      <header className="soon-head">
        <div>
          <h1 className="page-title">即將發售</h1>
          <span className="mute">
            {loading ? "載入中" : `未來 ${DAYS} 天 ${total} 部`}
          </span>
          <button
            aria-expanded={expanded}
            className="btn-text"
            onClick={() => setExpanded(!expanded)}
            type="button"
          >
            {expanded ? "只看一週" : "展開日曆"}
          </button>
        </div>
        <div aria-hidden="true" className="calendar calendar-head">
          {weekdays.map((day) => (
            <span key={day}>{day}</span>
          ))}
        </div>
        <div aria-label="發售日曆" className="calendar" role="group">
          {(expanded ? days : days.slice(week * 7, week * 7 + 7)).map((day) => (
            <Day
              day={day}
              key={day.date}
              onPick={setPicked}
              selected={day.date === date}
            />
          ))}
        </div>
      </header>
      <PullToRefresh onRefresh={refresh}>
        <div className="soon-day">
          <h2>{date && longDate(date)}</h2>
          <button
            aria-checked={followedOnly}
            aria-disabled={account === null}
            className="pill"
            onClick={toggleFollowed}
            role="switch"
            type="button"
          >
            {account === null && <Lock />}
            只看我追蹤的
          </button>
        </div>
        {date &&
          (followedOnly ? (
            <Rows
              videos={followed.filter((video) => isoDate(video) === date)}
            />
          ) : (
            <DayVideos date={date} key={date} />
          ))}
        {!date && !loading && (
          <p className="empty">
            {followedOnly
              ? upcoming.isError
                ? "載入失敗"
                : "你追蹤的近期沒有新片"
              : "目前沒有即將發售的影片"}
          </p>
        )}
      </PullToRefresh>
    </>
  );
}

function Day({
  day: { date, label, count, today },
  selected,
  onPick,
}: {
  day: CalendarDay;
  selected: boolean;
  onPick: (date: string) => void;
}) {
  return (
    <button
      aria-label={`${longDate(date)}，${count ? `${count} 部` : "沒有新片"}`}
      aria-pressed={selected}
      className={today ? "day-today" : ""}
      disabled={!count}
      onClick={() => onPick(date)}
      type="button"
    >
      <span>{label}</span>
      <small>{today ? "今天" : count ? `${count} 部` : ""}</small>
    </button>
  );
}

function DayVideos({ date }: { date: string }) {
  const query = useInfiniteVideos({
    release: "upcoming",
    start_date: date,
    end_date: nextDate(date),
    sort: "popular",
  });
  return (
    <>
      <Rows videos={query.videos} />
      <LoadMore query={query} />
    </>
  );
}

const Rows = ({ videos }: { videos: Video[] }) =>
  videos.map((video) => <SoonRow key={video.no} video={video} />);
