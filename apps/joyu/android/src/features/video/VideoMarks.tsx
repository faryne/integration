import { Bookmark } from "@app/components/Bookmark.tsx";
import { Icon } from "@app/components/Icon.tsx";
import { Lock } from "@app/components/Lock.tsx";
import { Pill } from "@app/components/Pill.tsx";
import { useVideoMark } from "@app/lib/marks.ts";

/** 想看／看過 */
export function MarkButtons({ no }: { no: string }) {
  const { mark, locked, toggle } = useVideoMark(no);
  return (
    <>
      <Pill
        icon={<Bookmark mark="want" />}
        label="想看"
        locked={locked}
        onClick={() => toggle("want")}
        selected={mark?.status === "want"}
      />
      <Pill
        icon={<Bookmark mark="watched" />}
        label="看過"
        locked={locked}
        onClick={() => toggle("watched")}
        selected={mark?.status === "watched"}
      />
    </>
  );
}

/** 標成看過之後才出現的五顆星 */
export function Rating({ no }: { no: string }) {
  const { mark, rate } = useVideoMark(no);
  if (mark?.status !== "watched") return null;
  return (
    <div className="rating">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          aria-label={`${star} 星`}
          aria-pressed={mark.rating === star}
          className="icon-btn"
          key={star}
          onClick={() => rate(star)}
          type="button"
        >
          <Icon filled={mark.rating >= star} name="star" size={28} />
        </button>
      ))}
    </div>
  );
}

/** 只有書籤圖示的「想看」：首頁主打、即將發售 */
export function WantButton({
  no,
  className,
}: {
  no: string;
  className: string;
}) {
  const { mark, locked, toggle } = useVideoMark(no);
  const wanted = mark?.status === "want";
  return (
    <button
      aria-disabled={locked}
      aria-label="想看"
      aria-pressed={wanted}
      className={className}
      onClick={() => toggle("want")}
      type="button"
    >
      <Icon filled={wanted} name="bookmark" />
      {locked && <Lock badge />}
    </button>
  );
}
