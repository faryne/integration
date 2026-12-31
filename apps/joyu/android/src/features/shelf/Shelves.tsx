import type { Video } from "@/types/av.ts";

import { groupShelves, shelfRows } from "@app/lib/shelves.ts";

import { Rack } from "./Rack.tsx";

/** 依月份、年份分組的片架；影片要先照日期排好 */
export function Shelves({
  id,
  videos,
  hasMore,
}: {
  id: string;
  videos: Video[];
  hasMore: boolean;
}) {
  return groupShelves(videos).map(({ label, videos }, i, shelves) => (
    <Shelf
      // 最後一組可能還有片子沒載入，部數先標「以上」
      hasMore={hasMore && i === shelves.length - 1}
      id={`${id}/${label}`}
      key={label}
      label={label}
      videos={videos}
    />
  ));
}

/** 一個標題底下的片架，片多時擺成好幾排 */
export function Shelf({
  id,
  label,
  videos,
  hasMore = false,
}: {
  id: string;
  label: string;
  videos: Video[];
  hasMore?: boolean;
}) {
  return (
    <section>
      <div className="shelf-head">
        <h2>{label}</h2>
        <span className="mute">
          {videos.length} 部{hasMore && "以上"}
        </span>
      </div>
      {shelfRows(videos).map((row, i) => (
        <Rack
          id={`${id}/${i}`}
          key={i}
          label={i ? `${label}，第 ${i + 1} 排` : label}
          videos={row}
        />
      ))}
    </section>
  );
}
