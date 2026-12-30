import { groupShelves } from "@app/lib/shelves.ts";
import type { AppVideo } from "@app/lib/video.ts";

import { Rack } from "./Rack.tsx";

/** 依月份、年份分成好幾排的片架；影片要先照日期排好 */
export function Shelves({ id, videos }: { id: string; videos: AppVideo[] }) {
  return groupShelves(videos).map(({ key, label, videos }) => (
    <Shelf id={`${id}/${key}`} key={key} label={label} videos={videos} />
  ));
}

/** 有標題與部數的一排片架 */
export function Shelf({
  id,
  label,
  videos,
}: {
  id: string;
  label: string;
  videos: AppVideo[];
}) {
  return (
    <section>
      <div className="shelf-head">
        <h2>{label}</h2>
        <span className="mute">{videos.length} 部</span>
      </div>
      <Rack id={id} label={label} videos={videos} />
    </section>
  );
}
