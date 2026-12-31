import type { Video } from "@/types/av.ts";

import { Icon } from "@app/components/Icon.tsx";
import { Lock } from "@app/components/Lock.tsx";
import { followKindLabels, useFollow } from "@app/lib/follows.ts";
import { searchVideosBy, type VideoFilterKey } from "@app/lib/search.ts";
import { dottedDate, durationText } from "@app/lib/video.ts";

/** 作品資料；發售商、品牌、系列、監督、標籤點了會去搜尋同條件的片，旁邊的愛心是追蹤 */
export function VideoMeta({ video }: { video: Video }) {
  const conditions: [VideoFilterKey, string[] | undefined][] = [
    ["maker", video.makers],
    ["label", video.labels],
    ["series", video.series],
    ["director", video.directors],
    ["tag", video.tags],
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
        {conditions.map(([kind, raw]) => {
          // 舊資料的陣列可能夾雜空字串或重複的值
          const values = [...new Set(raw?.filter(Boolean))];
          return (
            values.length > 0 && (
              <div key={kind}>
                <dt>{followKindLabels[kind]}</dt>
                <dd>
                  {values.map((value) => (
                    <Condition key={value} kind={kind} value={value} />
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

function Condition({ kind, value }: { kind: VideoFilterKey; value: string }) {
  const { following, locked, toggle } = useFollow({ kind, value });
  return (
    <span className="meta-value">
      <button onClick={() => searchVideosBy(kind, value)} type="button">
        {value}
      </button>
      <button
        aria-disabled={locked}
        aria-label={`追蹤${followKindLabels[kind]} ${value}`}
        aria-pressed={following}
        className="icon-btn"
        onClick={toggle}
        type="button"
      >
        <Icon filled={following} name="heart" size={18} />
        {locked && <Lock badge />}
      </button>
    </span>
  );
}
