import { useState } from "react";

import { Cover } from "@app/components/Cover.tsx";
import { Icon } from "@app/components/Icon.tsx";
import { toggleMark, useMarks } from "@app/lib/marks.ts";
import { openVideo } from "@app/lib/navigation.ts";
import { useVideos } from "@app/lib/queries.ts";
import { castText, displayNo, shortDate } from "@app/lib/video.ts";

const SLIDES = 3;

/** 首頁主打：即將發售裡收藏數最高的三部（已配信的影片沒有熱門排序可用） */
export function HomeHero() {
  const query = useVideos({ release: "upcoming", sort: "popular" });
  const marks = useMarks();
  const [index, setIndex] = useState(0);
  const videos = query.data?.data?.slice(0, SLIDES) ?? [];
  const video = videos[index];
  if (!video)
    return query.isPending && <div aria-hidden="true" className="hero" />;
  const wanted = marks[video.no]?.kind === "want";
  return (
    <section aria-label="最多人期待" className="hero">
      <Cover video={video} />
      <div className="hero-text">
        <span className="kicker">最多人期待</span>
        <h2 className="clamp-2">{video.title}</h2>
        <p className="ellipsis">
          <b>{castText(video)}</b>
          <span className="mute">
            {displayNo(video)}・{shortDate(video.vod_date)} 配信
          </span>
        </p>
        <div>
          <button
            className="btn btn-fill"
            onClick={() => openVideo(video)}
            type="button"
          >
            查看作品
            <Icon name="arrow" size={19} />
          </button>
          <button
            aria-label="想看"
            aria-pressed={wanted}
            className="hero-save"
            onClick={() => toggleMark(video, "want")}
            type="button"
          >
            <Icon filled={wanted} name="bookmark" size={20} />
          </button>
        </div>
      </div>
      <div className="hero-pips">
        {videos.map(({ no }, i) => (
          <button
            aria-label={`第 ${i + 1} 部`}
            aria-pressed={i === index}
            key={no}
            onClick={() => setIndex(i)}
            type="button"
          />
        ))}
      </div>
    </section>
  );
}
