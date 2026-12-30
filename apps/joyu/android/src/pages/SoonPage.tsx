import "./SoonPage.css";

import { useState } from "react";

import { useUpcomingDates } from "@/apis/av/upcoming.ts";
import { jstDatePlus } from "@/helpers/upcoming.ts";

import { LoadMore } from "@app/components/LoadMore.tsx";
import {
  buildCalendar,
  type CalendarDay,
  countByDate,
  isoDate,
  longDate,
  nextDate,
  uniqueVideos,
  weekdays,
} from "@app/lib/calendar.ts";
import { listFollows, useFollows } from "@app/lib/follows.ts";
import { useFollowVideos, useInfiniteVideos } from "@app/lib/queries.ts";
import type { AppVideo } from "@app/lib/video.ts";

import { SoonRow } from "./SoonRow.tsx";

/** 後端只抓未來 30 天的預約作品（end_date 不含當天） */
const DAYS = 30;

export function SoonPage() {
  const [followedOnly, setFollowedOnly] = useState(false);
  const [picked, setPicked] = useState<string>();
  const [expanded, setExpanded] = useState(true);
  const follows = listFollows(useFollows());
  const dates = useUpcomingDates({});
  const queries = useFollowVideos(
    follows,
    { release: "upcoming", end_date: jstDatePlus(DAYS + 1) },
    followedOnly,
  );
  const followed = uniqueVideos(
    queries.flatMap(({ data }) => data?.data ?? []),
  );

  const counts = followedOnly ? countByDate(followed) : (dates.data ?? []);
  const loading = followedOnly
    ? queries.some(({ isPending }) => isPending)
    : dates.isPending;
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
      <div className="scroll">
        <div className="soon-day">
          <h2>{date && longDate(date)}</h2>
          <button
            aria-checked={followedOnly}
            className="pill"
            onClick={() => setFollowedOnly(!followedOnly)}
            role="switch"
            type="button"
          >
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
              ? follows.length > 0
                ? "追蹤的女優近期沒有新片"
                : "還沒有追蹤任何女優"
              : "目前沒有即將發售的影片"}
          </p>
        )}
      </div>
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

const Rows = ({ videos }: { videos: AppVideo[] }) =>
  videos.map((video) => <SoonRow key={video.no} video={video} />);
