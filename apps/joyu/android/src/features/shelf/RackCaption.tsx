import { isUpcoming } from "@/helpers/upcoming.ts";
import type { Video } from "@/types/av.ts";

import { openVideo } from "@app/lib/navigation.ts";
import {
  castText,
  displayNo,
  durationText,
  shortDate,
} from "@app/lib/video.ts";

/** 片架下面那一列：抽出來的是哪一片，點了打開 */
export const RackCaption = ({ video }: { video: Video }) => (
  <button
    className="rack-caption"
    onClick={() => openVideo(video)}
    type="button"
  >
    <span>
      <b className="ellipsis">{video.title}</b>
      <span className="ellipsis mute">
        {[
          castText(video),
          displayNo(video),
          isUpcoming(video)
            ? `${shortDate(video.vod_date)} 配信`
            : durationText(video),
        ].join("・")}
      </span>
    </span>
    <span className="rack-open">抽出來看</span>
  </button>
);
