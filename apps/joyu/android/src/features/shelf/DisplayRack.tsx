import "./DisplayRack.css";

import { useState } from "react";

import { isUpcoming } from "@/helpers/upcoming.ts";
import type { Video } from "@/types/av.ts";

import { Bookmark } from "@app/components/Bookmark.tsx";
import { Cover } from "@app/components/Cover.tsx";
import { Icon } from "@app/components/Icon.tsx";
import { useMarks } from "@app/lib/marks.ts";
import { openVideo } from "@app/lib/navigation.ts";
import { displayNo, shortDate } from "@app/lib/video.ts";

import { RackCaption } from "./RackCaption.tsx";
import { SpineRow } from "./SpineRow.tsx";
import { wrapSpines } from "./spine.ts";
import { useWidth } from "./useWidth.ts";

/**
 * 出租店的展示架：前三部露出封面，其餘按了才展開成一排排書背。
 * 只管畫面，影片從哪裡來、怎麼分批載入由呼叫端決定，所以片單以外的地方也能用
 */
export function DisplayRack({
  label,
  total,
  front,
  rest,
  open,
  onToggle,
  pageSize,
  loading,
  failed,
  onMore,
}: {
  label: string;
  /** 全部幾部，包含還沒載入的 */
  total: number;
  /** 露出封面的，最多三部 */
  front: Video[];
  /** 其餘目前載入的 */
  rest: Video[];
  open: boolean;
  onToggle: () => void;
  /** 一批幾部，寫在「再看 N 部」上 */
  pageSize: number;
  loading: boolean;
  failed: boolean;
  /** 載入下一批；失敗後重試也是叫它 */
  onMore: () => void;
}) {
  const { ref, width } = useWidth(window.innerWidth - 32);
  // 記番號不記位置：多載入一批、重新排序後還是同一片
  const [pulledNo, setPulledNo] = useState<string>();
  const hidden = total - front.length;
  const left = hidden - rest.length;
  const pulled = rest.find(({ no }) => no === pulledNo);

  return (
    <div className="display-rack" ref={ref}>
      <div className="display-front">
        {front.map((video) => (
          <FrontCover key={video.no} video={video} />
        ))}
        {hidden > 0 && (
          <button
            aria-expanded={open}
            aria-label={open ? `收起${label}` : `展開${label}其餘 ${hidden} 部`}
            className="display-side"
            onClick={() => {
              setPulledNo(undefined);
              onToggle();
            }}
            type="button"
          >
            {open ? (
              "收起"
            ) : (
              <>
                其餘
                <span>{hidden} 部</span>
              </>
            )}
            <Icon name={open ? "up" : "down"} size={20} />
          </button>
        )}
      </div>
      <div aria-hidden="true" className="display-lip">
        {front.map((video) => (
          <span className="ellipsis" key={video.no}>
            {isUpcoming(video)
              ? `${shortDate(video.vod_date)} 配信`
              : displayNo(video)}
          </span>
        ))}
      </div>
      {open && (
        <>
          {wrapSpines(rest, width).map((row, i) => (
            <SpineRow
              focus={row.findIndex(({ no }) => no === pulledNo)}
              key={row[0].no}
              label={`${label}，第 ${i + 1} 排`}
              onFocus={(index) => setPulledNo(row[index].no)}
              videos={row}
            />
          ))}
          {pulled && <RackCaption video={pulled} />}
          {loading ? (
            <p className="loading">載入中</p>
          ) : (
            left > 0 && (
              <button
                className="btn btn-line display-more"
                onClick={onMore}
                type="button"
              >
                {failed
                  ? "再試一次"
                  : `再看 ${Math.min(pageSize, left)} 部（還有 ${left} 部）`}
              </button>
            )
          )}
        </>
      )}
    </div>
  );
}

function FrontCover({ video }: { video: Video }) {
  const mark = useMarks().get(video.no)?.status;
  return (
    <button
      aria-label={`${video.title} ${displayNo(video)}`}
      className="display-cover"
      onClick={() => openVideo(video)}
      type="button"
    >
      <Cover video={video} />
      <span className="display-title">
        <span className="clamp-2">{video.title}</span>
      </span>
      {mark && <Bookmark mark={mark} />}
    </button>
  );
}
