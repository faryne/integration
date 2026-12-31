import { memo } from "react";

import { isUpcoming } from "@/helpers/upcoming.ts";
import type { Video } from "@/types/av.ts";

import { Bookmark } from "@app/components/Bookmark.tsx";
import { Cover } from "@app/components/Cover.tsx";
import type { MarkKind } from "@app/lib/marks.ts";
import { openVideo } from "@app/lib/navigation.ts";
import { displayNo, makerNo, shortDate, spineTitle } from "@app/lib/video.ts";

import { spineColor, spineWidth } from "./spine.ts";

/** 片架上的一片；滑動時會一直重畫，所以只在自己的狀態變了才更新 */
export const Disc = memo(function Disc({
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
      {mark && <Bookmark mark={mark} />}
      <span aria-hidden="true" className="disc-front" style={{ left: width }}>
        {near && <Cover video={video} />}
        <span className="disc-shine" />
      </span>
    </button>
  );
});
