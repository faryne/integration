import type { Video } from "@/types/av.ts";

import { searchVideosBy, type VideoFilterKey } from "@app/lib/search.ts";
import { dottedDate, durationText } from "@app/lib/video.ts";

/** 作品資料；發售商、系列、導演、標籤點了會去搜尋同條件的片 */
export function VideoMeta({ video }: { video: Video }) {
  const links: [string, VideoFilterKey, string[] | undefined][] = [
    ["發售商", "maker", video.makers],
    ["系列", "series", video.series],
    ["導演", "director", video.directors],
    ["標籤", "tag", video.tags],
  ];
  return (
    <section>
      <div className="section-head">
        <h2>作品資料</h2>
      </div>
      <dl className="meta">
        <div>
          <dt>配信日</dt>
          <dd>{dottedDate(video)}</dd>
        </div>
        <div>
          <dt>片長</dt>
          <dd>{durationText(video)}</dd>
        </div>
        {links.map(([label, key, raw]) => {
          // 舊資料的陣列可能夾雜空字串
          const values = raw?.filter(Boolean) ?? [];
          return (
            values.length > 0 && (
              <div key={key}>
                <dt>{label}</dt>
                <dd>
                  {values.map((value) => (
                    <button
                      key={value}
                      onClick={() => searchVideosBy(key, value)}
                      type="button"
                    >
                      {value}
                    </button>
                  ))}
                </dd>
              </div>
            )
          );
        })}
      </dl>
    </section>
  );
}
