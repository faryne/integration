import "./SwipeCard.css";

import type { DeckCard } from "@/apis/av/joyu_deck.ts";
import { deckReasonText } from "@/helpers/joyuDeck.ts";
import type { Video } from "@/types/av.ts";

import { Cover } from "@app/components/Cover.tsx";
import { Icon } from "@app/components/Icon.tsx";
import { Lock } from "@app/components/Lock.tsx";
import { useLoginAsk } from "@app/lib/loginGate.ts";
import { useMarks, useSaveMark } from "@app/lib/marks.ts";
import { openMissav } from "@app/lib/missav.ts";
import { openVideo, useSheetStack } from "@app/lib/navigation.ts";
import { recordSignal, undoSkip } from "@app/lib/signals.ts";
import { swipeCard, undoSwipe, useDeck } from "@app/lib/swipeDeck.ts";
import { castText, displayNo } from "@app/lib/video.ts";

import { useStory } from "./useStory.ts";
import { isUpward, useSwipe } from "./useSwipe.ts";

/** 換片時重新掛上，劇照進度與手勢狀態才會歸零 */
export function SwipeCard(props: { card: DeckCard; next?: Video }) {
  return <Card key={props.card.video.no} {...props} />;
}

function Card({ card, next }: { card: DeckCard; next?: Video }) {
  const { video, reason } = card;
  const stills = video.images?.map(({ preview }) => preview) ?? [];
  const canUndo = useDeck().done.length > 0;
  const { get, locked } = useMarks();
  const { canSave, save } = useSaveMark();
  const play = () => void openMissav(video);
  const { offset, leaving, choose, drag } = useSwipe({
    onPlay: play,
    canChoose: (choice) => choice === "skip" || canSave("加入想看"),
    onChoose: (choice) => {
      if (choice === "want") save(video.no, { status: "want", rating: 0 });
      else recordSignal(video.no, "skip");
      swipeCard(choice, get(video.no));
    },
  });
  const sheetOpen = useSheetStack().length > 0;
  const asking = useLoginAsk() !== "";
  // 按著、滑動中，或被抽屜與提示蓋住時先停
  const story = useStory(
    stills,
    sheetOpen || asking || offset !== null || leaving !== null,
  );
  const { frame } = story;
  const undo = () => {
    const last = undoSwipe();
    if (last?.choice === "want") save(last.video.no, last.previous ?? null);
    else if (last) undoSkip(last.video.no);
  };

  const { x, y } = offset ?? { x: 0, y: 0 };
  const upward = isUpward({ x, y });
  const side = leaving ? 0 : upward ? 0 : x;
  const transform = leaving
    ? `translateX(${leaving === "want" ? 130 : -130}%) rotate(${leaving === "want" ? 18 : -18}deg)`
    : `translate(${x}px, ${y}px) rotate(${x / 18}deg)`;

  return (
    <div className="swipe-area" {...drag}>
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
          <div
            className="swipe-picture"
            // 點左邊三分之一看上一張劇照，其他地方看下一張
            onClick={(e) => {
              const { left, width } = e.currentTarget.getBoundingClientRect();
              if (e.clientX - left < width / 3) story.previous();
              else story.next();
            }}
          >
            {frame === 0 ? (
              <Cover alt={`${video.title} 封面`} video={video} />
            ) : (
              <img
                alt={`劇照 ${frame}`}
                draggable={false}
                key={frame}
                onError={story.onLoad}
                onLoad={story.onLoad}
                src={stills[frame - 1]}
              />
            )}
            <span
              className={`swipe-stamp stamp-want ${locked ? "stamp-locked" : ""}`}
              style={{ opacity: leaving === "want" ? 1 : side / 90 }}
            >
              {locked ? "要先登入" : "想看"}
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
          {stills.length > 0 && (
            <div aria-hidden="true" className="swipe-frames">
              {["cover", ...stills].map((still, i) => (
                <span className={i < frame ? "seen" : ""} key={still}>
                  {i === frame && (
                    <span
                      className={story.playing ? "playing" : ""}
                      onAnimationEnd={story.finish}
                      style={{
                        animationPlayState: story.running
                          ? "running"
                          : "paused",
                      }}
                    />
                  )}
                </span>
              ))}
            </div>
          )}
          {stills.length > 0 && (
            <button
              aria-label="下一張劇照，按住快轉"
              className="swipe-skim"
              // 鍵盤與螢幕閱讀器沒有按住的動作，按一次換一張
              onClick={(e) => e.detail === 0 && story.next()}
              onContextMenu={(e) => e.preventDefault()}
              onLostPointerCapture={story.stopSkim}
              onPointerDown={(e) => {
                // 按住是快轉，手指晃動不要把卡片滑走
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                story.startSkim();
              }}
              type="button"
            >
              <Icon name="next" />
            </button>
          )}
          <button
            className="swipe-info"
            onClick={() => openVideo(video)}
            type="button"
          >
            <Caption reason={deckReasonText(reason)} video={video} />
          </button>
        </div>
      </div>
      <div className="swipe-actions">
        <button
          aria-label="復原上一張"
          className="swipe-small"
          disabled={!canUndo}
          onClick={undo}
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
          aria-disabled={locked}
          aria-label="想看"
          className="swipe-want"
          onClick={() => choose("want")}
          type="button"
        >
          <Icon name="bookmark" size={28} />
          {locked && <Lock badge />}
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
    </div>
  );
}

const Caption = ({ video, reason }: { video: Video; reason?: string }) => (
  <span className="swipe-caption">
    {reason && <span className="swipe-reason ellipsis">{reason}</span>}
    <span className="kicker">{displayNo(video)}</span>
    <b className="ellipsis">{video.title}</b>
    <span className="mute ellipsis">
      {[castText(video), video.tags?.[0], video.makers?.[0]]
        .filter(Boolean)
        .join("・")}
    </span>
  </span>
);
