import "./ActressShelf.css";

import { Icon } from "@app/components/Icon.tsx";
import { Lock } from "@app/components/Lock.tsx";
import { Portrait } from "@app/components/Portrait.tsx";
import { Rack } from "@app/features/shelf/Rack.tsx";
import {
  type ActressSummary,
  actressKey,
  useFollow,
} from "@app/lib/follows.ts";
import { openActress } from "@app/lib/navigation.ts";
import { useVideos, worksOf } from "@app/lib/queries.ts";
import { useInView } from "@app/lib/useInView.ts";

/** 搜尋結果裡的一位女優：拱形照片接著她的作品片架；快捲到時才載入作品 */
export function ActressShelf({ actress }: { actress: ActressSummary }) {
  const [ref, seen] = useInView<HTMLElement>(true);
  const works = useVideos(worksOf(actress), seen);
  const { following, locked, toggle } = useFollow({
    kind: "actress",
    value: actressKey(actress),
  });
  const videos = works.data?.data ?? [];
  const facts = [
    actress.height && `${actress.height} cm`,
    actress.cup && `${actress.cup} 罩杯`,
    works.data && `${works.data.total} 部作品`,
  ].filter(Boolean);

  return (
    <section ref={ref}>
      <div className="shelf-head actress-shelf-head">
        <h2>{actress.name}</h2>
        <span className="mute ellipsis">{facts.join("・")}</span>
        <button
          aria-disabled={locked}
          aria-label="追蹤"
          aria-pressed={following}
          className="icon-btn"
          onClick={toggle}
          type="button"
        >
          <Icon filled={following} name="heart" />
          {locked && <Lock badge />}
        </button>
      </div>
      <div className="actress-shelf">
        <button
          aria-label={`${actress.name}的資料`}
          onClick={() => openActress(actress)}
          type="button"
        >
          <Portrait
            className="portrait-arch"
            name={actress.name}
            photo={actress.photo}
          />
        </button>
        <div>
          {videos.length > 0 ? (
            <Rack
              id={`search/${actressKey(actress)}`}
              label={actress.name}
              videos={videos}
            />
          ) : (
            <p className="rack-waiting">
              {works.isSuccess
                ? "還沒有作品資料"
                : works.isError
                  ? "載入失敗"
                  : "載入中"}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
