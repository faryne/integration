import "./Rack.css";

import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";

import { isUpcoming } from "@/helpers/upcoming.ts";
import type { Video } from "@/types/av.ts";

import { Cover } from "@app/components/Cover.tsx";
import { type MarkKind, useMarks } from "@app/lib/marks.ts";
import { openVideo } from "@app/lib/navigation.ts";
import {
  castText,
  displayNo,
  durationText,
  makerNo,
  shortDate,
  spineTitle,
} from "@app/lib/video.ts";

import { leanAngle, rackOffset, spineColor, spineWidth } from "./spine.ts";
import { useScrub } from "./useScrub.ts";

// 各排片架停在哪一片；抽屜關掉再打開、切換分頁後還在原位
const lastFocus = new Map<string, number>();

/** 封面先載入前後幾片，滑過去時才不會空白 */
const PRELOAD = 2;

/**
 * 一排 DVD：平常只看得到書背，左右滑把其中一片轉到正面，再點一次打開。
 * id 用來記住停在哪一片，同時出現在畫面上的片架不能重複
 */
export function Rack({
  id,
  label,
  videos,
}: {
  id: string;
  label: string;
  videos: Video[];
}) {
  const { get: markOf } = useMarks();
  const [focus, setFocusState] = useState(
    Math.min(lastFocus.get(id) ?? 0, videos.length - 1),
  );
  // 片子變少（例如移出片單）時不要指到外面
  const current = Math.min(focus, videos.length - 1);
  const [sway, setSway] = useState(0);
  const { ref, width } = useWidth();

  const setFocus = (index: number) => {
    const next = Math.max(0, Math.min(videos.length - 1, index));
    if (next === current) return;
    lastFocus.set(id, next);
    setSway(Math.sign(current - next));
    setFocusState(next);
  };
  // 換片時整排晃一下
  useEffect(() => {
    if (!sway) return;
    const timer = setTimeout(() => setSway(0), 140);
    return () => clearTimeout(timer);
  }, [sway, focus]);

  const scrub = useScrub(current, setFocus);
  const select = useRef(setFocus);
  useEffect(() => {
    select.current = setFocus;
  });
  const [pick] = useState(() => (index: number) => select.current(index));

  const video = videos[current];
  if (!video) return null;
  const offset = rackOffset(videos.map(spineWidth), current, width);

  return (
    <div>
      <div className="rack-bleed">
        <div
          aria-label={label}
          className="rack"
          ref={ref}
          role="group"
          {...scrub}
        >
          <div
            className="rack-row"
            style={{ transform: `translateX(${offset}px)` }}
          >
            {videos.map((item, i) => (
              <Disc
                focused={i === current}
                index={i}
                key={item.no}
                mark={markOf(item.no)?.status}
                near={Math.abs(i - current) <= PRELOAD}
                onPick={pick}
                tilt={
                  i === current
                    ? 0
                    : (i > current ? leanAngle(i - current) : 0) + sway * 4
                }
                video={item}
              />
            ))}
          </div>
        </div>
        <div aria-hidden="true" className="rack-board" />
      </div>
      <button
        className="rack-caption"
        onClick={() => openVideo(video)}
        type="button"
      >
        <span>
          <b className="ellipsis">{video.title}</b>
          <span className="ellipsis mute">
            {[
              castText(video),
              displayNo(video),
              isUpcoming(video)
                ? `${shortDate(video.vod_date)} 配信`
                : durationText(video),
            ].join("・")}
          </span>
        </span>
        <span className="rack-open">抽出來看</span>
      </button>
    </div>
  );
}

/** 片架可視寬度，算置中用 */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(window.innerWidth - 16);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      // 分頁藏起來時寬度是 0，不要跟著算
      if (entry.contentRect.width) setWidth(entry.contentRect.width);
    });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

/** 片架上的一片；滑動時會一直重畫，所以只在自己的狀態變了才更新 */
const Disc = memo(function Disc({
  video,
  index,
  focused,
  near,
  tilt,
  mark,
  onPick,
}: {
  video: Video;
  index: number;
  focused: boolean;
  near: boolean;
  tilt: number;
  mark?: MarkKind;
  onPick: (index: number) => void;
}) {
  const upcoming = isUpcoming(video);
  const foot = upcoming
    ? shortDate(video.vod_date)
    : mark === "watched"
      ? "看過"
      : makerNo(video).slice(-3) || "無番號";
  const width = spineWidth(video);
  return (
    <button
      aria-label={`${video.title} ${displayNo(video)}`}
      aria-pressed={focused}
      className={`disc ${upcoming ? "disc-upcoming" : ""}`}
      onClick={() => (focused ? openVideo(video) : onPick(index))}
      style={{
        width: width + 2 + (focused ? 138 : 0),
        transform: focused ? "translateY(-3px)" : `rotate(${tilt}deg)`,
      }}
      type="button"
    >
      <span
        className="disc-spine"
        style={{ width, ...(!upcoming && spineColor(video)) }}
      >
        <span className="disc-title">{spineTitle(video)}</span>
        <span className="disc-foot">{foot}</span>
      </span>
      {mark === "want" && <span aria-hidden="true" className="disc-ribbon" />}
      <span aria-hidden="true" className="disc-front" style={{ left: width }}>
        {near && <Cover video={video} />}
        <span className="disc-shine" />
      </span>
    </button>
  );
});
