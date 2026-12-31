import type { Video } from "@/types/av.ts";

import { Cover } from "@app/components/Cover.tsx";
import { WantButton } from "@app/features/video/VideoMarks.tsx";
import { openVideo } from "@app/lib/navigation.ts";
import { castText, displayNo } from "@app/lib/video.ts";

/** 即將發售的一部片 */
export function SoonRow({ video }: { video: Video }) {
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
      <WantButton className="icon-btn" no={video.no} />
    </div>
  );
}
