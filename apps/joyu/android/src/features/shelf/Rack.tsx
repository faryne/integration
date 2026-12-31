import { useState } from "react";

import type { Video } from "@/types/av.ts";

import { RackCaption } from "./RackCaption.tsx";
import { SpineRow } from "./SpineRow.tsx";

// 各排片架停在哪一片；抽屜關掉再打開、切換分頁後還在原位
const lastFocus = new Map<string, number>();

/**
 * 一排 DVD：平常只看得到書背，左右滑把其中一片轉到正面，再點一次打開。
 * id 用來記住停在哪一片，同時出現在畫面上的片架不能重複
 */
export function Rack({
  id,
  label,
  videos,
}: {
  id: string;
  label: string;
  videos: Video[];
}) {
  const [focus, setFocus] = useState(lastFocus.get(id) ?? 0);
  // 片子變少時不要指到外面
  const current = Math.min(focus, videos.length - 1);
  const video = videos[current];
  if (!video) return null;
  return (
    <div>
      <div className="rack-bleed">
        <SpineRow
          focus={current}
          label={label}
          onFocus={(index) => {
            lastFocus.set(id, index);
            setFocus(index);
          }}
          videos={videos}
        />
      </div>
      <RackCaption video={video} />
    </div>
  );
}
