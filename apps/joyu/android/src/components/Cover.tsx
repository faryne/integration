import "./Cover.css";

import { useState } from "react";

import {
  AV_COVER_LOW_RES_WIDTH,
  avPackageLargeUrl,
  isAvCoverPlaceholder,
  isAvTinyThumb,
} from "@/helpers/avCover.ts";

import type { AppVideo } from "@app/lib/video.ts";

/**
 * 影片封面，填滿外層。規則跟網站的 AvCoverImage 相同：舊作的小圖改用 pl.jpg 右側，
 * DMM 的 NOW PRINTING 佔位圖或載入失敗時改顯示片名
 */
export function Cover({ video, alt = "" }: { video: AppVideo; alt?: string }) {
  // 換影片時整個重來
  return <CoverImage alt={alt} key={video.thumb} video={video} />;
}

type Stage = "thumb" | "jacket" | "missing";

function CoverImage({ video, alt }: { video: AppVideo; alt: string }) {
  const { thumb, title } = video;
  const jacket = avPackageLargeUrl(thumb);
  const [stage, setStage] = useState<Stage>(
    !thumb ? "missing" : jacket && isAvTinyThumb(thumb) ? "jacket" : "thumb",
  );
  // 大圖失敗過就退回小圖，不再換第二次
  const [jacketFailed, setJacketFailed] = useState(false);
  const [ready, setReady] = useState(false);

  const fail = () => {
    if (stage !== "jacket") return setStage("missing");
    setJacketFailed(true);
    setStage("thumb");
  };

  if (stage === "missing")
    return (
      <span aria-label={alt || undefined} className="cover">
        <span className="cover-missing">
          <span>{title}</span>
        </span>
      </span>
    );
  return (
    <span className="cover">
      <img
        alt={alt}
        className={`${stage === "jacket" ? "jacket" : ""} ${ready ? "ready" : ""}`}
        decoding="async"
        draggable={false}
        onError={fail}
        onLoad={({ currentTarget: img }) => {
          if (isAvCoverPlaceholder(img)) fail();
          else if (
            stage === "thumb" &&
            jacket &&
            !jacketFailed &&
            img.naturalWidth < AV_COVER_LOW_RES_WIDTH
          )
            setStage("jacket");
          else setReady(true);
        }}
        src={stage === "jacket" ? jacket! : thumb}
      />
    </span>
  );
}
