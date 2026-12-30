import { Icon } from "@app/components/Icon.tsx";
import { Pill } from "@app/components/Pill.tsx";
import { rate, toggleMark, useMarks } from "@app/lib/marks.ts";
import type { AppVideo } from "@app/lib/video.ts";

/** 想看／看過 */
export function MarkButtons({ video }: { video: AppVideo }) {
  const kind = useMarks()[video.no]?.kind;
  return (
    <>
      <Pill
        label="想看"
        onClick={() => toggleMark(video, "want")}
        selected={kind === "want"}
      />
      <Pill
        label="看過"
        onClick={() => toggleMark(video, "watched")}
        selected={kind === "watched"}
      />
    </>
  );
}

/** 標成看過之後才出現的五顆星 */
export function Rating({ no }: { no: string }) {
  const mark = useMarks()[no];
  if (mark?.kind !== "watched") return null;
  return (
    <div className="rating">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          aria-label={`${star} 星`}
          aria-pressed={mark.rating === star}
          className="icon-btn"
          key={star}
          onClick={() => rate(no, star)}
          type="button"
        >
          <Icon filled={mark.rating >= star} name="star" size={28} />
        </button>
      ))}
    </div>
  );
}
