import "./DiscBox.css";

import { isUpcoming } from "@/helpers/upcoming.ts";
import type { Video } from "@/types/av.ts";

import { Cover } from "@app/components/Cover.tsx";
import { Icon } from "@app/components/Icon.tsx";
import { spineColor } from "@app/features/shelf/spine.ts";
import {
  castText,
  displayNo,
  dottedDate,
  durationText,
  makerNo,
  shortDate,
  spineTitle,
} from "@app/lib/video.ts";

import { faces } from "./boxAngle.ts";
import { useBoxTurn } from "./useBoxTurn.ts";
import { useJacket } from "./useJacket.ts";
import type { PlayStep } from "./usePlayDisc.ts";

/**
 * 立體的 DVD 外盒：左右拖曳看書背與封底；抽屜拉到全開時盒蓋掀開，露出光碟（播放）與劇照。
 * 還沒配信的包著膠膜，打不開
 */
export function DiscBox({
  video,
  full,
  setFull,
  playStep,
  onPlay,
  onOpenBooklet,
}: {
  video: Video;
  full: boolean;
  setFull: (full: boolean) => void;
  /** 播放前的動畫演到哪裡，見 usePlayDisc.ts */
  playStep: PlayStep;
  onPlay: () => void;
  onOpenBooklet: () => void;
}) {
  const sealed = isUpcoming(video);
  const opened = full && !sealed;
  const { box, style, face, turnTo, drag } = useBoxTurn(!opened);
  const stills = video.images ?? [];

  return (
    <div>
      <div
        className={`box-stage ${sealed ? "box-sealed" : ""} ${opened ? "box-opened" : ""} ${playStep === "opening" ? "box-unboxing" : ""}`}
        ref={box}
        style={style}
        {...drag}
      >
        <div aria-hidden="true" className="box-glow">
          <Cover video={video} />
        </div>
        <div aria-hidden="true" className="box-floor follow-open" />
        <div className="box-place follow-open">
          <div className="box-enter">
            <div className="box follow-open">
              <BoxBack video={video} />
              <div className="box-tray">
                {/* 透明底座，看得到底下印的封面 */}
                <div aria-hidden="true" className="box-tray-print">
                  <Cover video={video} />
                </div>
                {makerNo(video) ? (
                  <button
                    aria-label="按光碟播放"
                    className="box-disc"
                    disabled={!opened}
                    onClick={onPlay}
                    type="button"
                  >
                    <span
                      className={`box-disc-face follow-open ${playStep === "spinning" ? "spinning" : ""}`}
                    >
                      <span>
                        <Cover video={video} />
                      </span>
                    </span>
                    <span className="box-disc-hub">
                      <Icon filled name="play" />
                    </span>
                  </button>
                ) : (
                  <span className="box-no-disc">沒有光碟</span>
                )}
              </div>
              <div
                aria-hidden="true"
                className="box-spine"
                style={spineColor(video)}
              >
                <span>{spineTitle(video)}</span>
                <span>{displayNo(video)}</span>
              </div>
              <div aria-hidden="true" className="box-edge" />
              <div className="box-lid follow-open">
                <div className="box-front">
                  <Cover alt={`${video.title} 封面`} video={video} />
                  <span aria-hidden="true" className="box-gloss" />
                  {sealed && (
                    <>
                      <span aria-hidden="true" className="box-wrap" />
                      <span className="box-sticker">
                        <span>{shortDate(video.vod_date)}</span>
                        <span>開封</span>
                      </span>
                    </>
                  )}
                </div>
                <button
                  className="box-booklet"
                  disabled={!opened || stills.length === 0}
                  onClick={onOpenBooklet}
                  type="button"
                >
                  <span>
                    {stills[0] && (
                      <img alt="" draggable={false} src={stills[0].preview} />
                    )}
                  </span>
                  <b>
                    {stills.length > 0
                      ? `劇照 ${stills.length} 張`
                      : "沒有劇照"}
                  </b>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="box-faces">
        {faces.map((item) => (
          <button
            aria-pressed={!opened && item === face}
            key={item.label}
            onClick={() => {
              turnTo(item);
              if (opened) setFull(false);
            }}
            type="button"
          >
            {item.label}
          </button>
        ))}
        {!sealed && (
          <button
            aria-pressed={opened}
            onClick={() => setFull(true)}
            type="button"
          >
            打開
          </button>
        )}
      </div>
    </div>
  );
}

/** 封底：用整片外盒圖的左半邊；沒有外盒圖時排三張劇照與基本資料 */
function BoxBack({ video }: { video: Video }) {
  const jacket = useJacket(video.thumb);
  if (jacket)
    return (
      <div className="box-back box-back-print">
        <img alt={`${video.title} 封底`} draggable={false} src={jacket} />
      </div>
    );

  const facts = [
    ["番號", makerNo(video) || "還沒有"],
    ["出演", castText(video)],
    ["配信", dottedDate(video)],
    ["片長", durationText(video)],
    ["發售", video.makers?.[0]],
    ["標籤", video.tags?.slice(0, 3).join("、")],
  ];
  return (
    <div className="box-back">
      <div aria-hidden="true" className="box-shots">
        {video.images?.slice(1, 4).map(({ thumb }) => (
          <img alt="" draggable={false} key={thumb} src={thumb} />
        ))}
      </div>
      {facts.map(
        ([name, value]) =>
          value && (
            <div className="box-fact" key={name}>
              <span className="mute">{name}</span>
              <span className="ellipsis">{value}</span>
            </div>
          ),
      )}
    </div>
  );
}
