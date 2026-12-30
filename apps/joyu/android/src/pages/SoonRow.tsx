import { Cover } from "@app/components/Cover.tsx";
import { Icon } from "@app/components/Icon.tsx";
import { toggleMark, useMarks } from "@app/lib/marks.ts";
import { openVideo } from "@app/lib/navigation.ts";
import { type AppVideo, castText, displayNo } from "@app/lib/video.ts";

/** 即將發售的一部片 */
export function SoonRow({ video }: { video: AppVideo }) {
  const wanted = useMarks()[video.no]?.kind === "want";
  return (
    <div className="soon-row">
      <button onClick={() => openVideo(video)} type="button">
        <span className="soon-cover">
          <Cover video={video} />
        </span>
        <span className="soon-text">
          <b className="soon-no">{displayNo(video)}</b>
          <b className="clamp-2">{video.title}</b>
          <span className="mute ellipsis">{castText(video)}</span>
          <span className="mute ellipsis">{video.makers?.[0]}</span>
        </span>
      </button>
      <button
        aria-label="想看"
        aria-pressed={wanted}
        className="icon-btn"
        onClick={() => toggleMark(video, "want")}
        type="button"
      >
        <Icon filled={wanted} name="bookmark" />
      </button>
    </div>
  );
}
