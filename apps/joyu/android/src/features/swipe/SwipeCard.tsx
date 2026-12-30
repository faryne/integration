import "./SwipeCard.css";

import { useState } from "react";

import type { Video } from "@/types/av.ts";

import { Cover } from "@app/components/Cover.tsx";
import { Icon } from "@app/components/Icon.tsx";
import { openMissav } from "@app/lib/missav.ts";
import { openVideo } from "@app/lib/navigation.ts";
import { undoSwipe, useDeck } from "@app/lib/swipeDeck.ts";
import { castText, displayNo } from "@app/lib/video.ts";

import { isUpward, useSwipe } from "./useSwipe.ts";

/** 封面之後最多再看幾張劇照 */
const STILLS = 4;

/** 換片時重新掛上，劇照進度與手勢狀態才會歸零 */
export function SwipeCard(props: { video: Video; next?: Video }) {
  return <Card key={props.video.no} {...props} />;
}

function Card({ video, next }: { video: Video; next?: Video }) {
  const stills = video.images?.slice(0, STILLS) ?? [];
  const [frame, setFrame] = useState(0);
  const canUndo = useDeck().done.length > 0;
  const play = () => void openMissav(video);
  const { offset, leaving, choose, drag } = useSwipe({
    onTap: () => setFrame((frame + 1) % (stills.length + 1)),
    onPlay: play,
  });

  const { x, y } = offset ?? { x: 0, y: 0 };
  const upward = isUpward({ x, y });
  const side = leaving ? 0 : upward ? 0 : x;
  const transform = leaving
    ? `translateX(${leaving === "want" ? 130 : -130}%) rotate(${leaving === "want" ? 18 : -18}deg)`
    : `translate(${x}px, ${y}px) rotate(${x / 18}deg)`;

  return (
    <>
      <div className="swipe-stage">
        {next && (
          <div aria-hidden="true" className="swipe-card swipe-next">
            <Cover video={next} />
            <Caption video={next} />
          </div>
        )}
        <div
          className={`swipe-card ${offset ? "swiping" : ""}`}
          style={{ transform }}
        >
          <div className="swipe-picture" {...drag}>
            {frame === 0 ? (
              <Cover alt={`${video.title} 封面`} video={video} />
            ) : (
              <img
                alt={`劇照 ${frame}`}
                draggable={false}
                src={stills[frame - 1].preview}
              />
            )}
            <span
              className="swipe-stamp stamp-want"
              style={{ opacity: leaving === "want" ? 1 : side / 90 }}
            >
              想看
            </span>
            <span
              className="swipe-stamp stamp-skip"
              style={{ opacity: leaving === "skip" ? 1 : -side / 90 }}
            >
              換一道
            </span>
            <span
              className="swipe-stamp stamp-play"
              style={{ opacity: upward ? -y / 90 : 0 }}
            >
              播放
            </span>
          </div>
          <div aria-hidden="true" className="swipe-frames">
            {[0, ...stills].map((_, i) => (
              <span className={i === frame ? "current" : ""} key={i} />
            ))}
          </div>
          <button
            className="swipe-info"
            onClick={() => openVideo(video)}
            type="button"
          >
            <Caption video={video} />
          </button>
        </div>
      </div>
      <div className="swipe-actions">
        <button
          aria-label="復原上一張"
          className="swipe-small"
          disabled={!canUndo}
          onClick={undoSwipe}
          type="button"
        >
          <Icon name="undo" />
        </button>
        <button
          aria-label="換一道"
          onClick={() => choose("skip")}
          type="button"
        >
          <Icon name="close" size={28} />
        </button>
        <button
          aria-label="想看"
          className="swipe-want"
          onClick={() => choose("want")}
          type="button"
        >
          <Icon name="bookmark" size={28} />
        </button>
        <button
          aria-label="在 MissAV 播放"
          className="swipe-small"
          onClick={play}
          type="button"
        >
          <Icon filled name="play" />
        </button>
      </div>
    </>
  );
}

const Caption = ({ video }: { video: Video }) => (
  <span className="swipe-caption">
    <span className="kicker">{displayNo(video)}</span>
    <b className="ellipsis">{video.title}</b>
    <span className="mute ellipsis">
      {[castText(video), video.tags?.[0], video.makers?.[0]]
        .filter(Boolean)
        .join("・")}
    </span>
  </span>
);
