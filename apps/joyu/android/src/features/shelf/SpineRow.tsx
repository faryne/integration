import "./Rack.css";

import { useEffect, useRef, useState } from "react";

import type { Video } from "@/types/av.ts";

import { useMarks } from "@app/lib/marks.ts";

import { Disc } from "./Disc.tsx";
import { leanAngle, rackOffset, spineWidth } from "./spine.ts";
import { useScrub } from "./useScrub.ts";
import { useWidth } from "./useWidth.ts";

/** 封面先載入前後幾片，滑過去時才不會空白 */
const PRELOAD = 2;

/** 一排書背與底下的層板；focus 是抽出來的那片，-1 是都沒抽。抽出來之後可以左右滑換片 */
export function SpineRow({
  label,
  videos,
  focus,
  onFocus,
}: {
  label: string;
  videos: Video[];
  focus: number;
  onFocus: (index: number) => void;
}) {
  const { get: markOf } = useMarks();
  const [sway, setSway] = useState(0);
  const { ref, width } = useWidth(window.innerWidth - 16);
  const pulled = focus >= 0;

  const setFocus = (index: number) => {
    const next = Math.max(0, Math.min(videos.length - 1, index));
    if (next === focus) return;
    if (pulled) setSway(Math.sign(focus - next));
    onFocus(next);
  };
  // 換片時整排晃一下
  useEffect(() => {
    if (!sway) return;
    const timer = setTimeout(() => setSway(0), 140);
    return () => clearTimeout(timer);
  }, [sway, focus]);

  const scrub = useScrub(focus, (index) => {
    if (pulled) setFocus(index);
  });
  const select = useRef(setFocus);
  useEffect(() => {
    select.current = setFocus;
  });
  const [pick] = useState(() => (index: number) => select.current(index));
  const offset = rackOffset(videos.map(spineWidth), focus, width);

  return (
    <>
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
          {videos.map((video, i) => (
            <Disc
              focused={i === focus}
              index={i}
              key={video.no}
              mark={markOf(video.no)?.status}
              near={pulled && Math.abs(i - focus) <= PRELOAD}
              onPick={pick}
              tilt={
                !pulled || i === focus
                  ? 0
                  : (i > focus ? leanAngle(i - focus) : 0) + sway * 4
              }
              video={video}
            />
          ))}
        </div>
      </div>
      <div aria-hidden="true" className="rack-board" />
    </>
  );
}
