import "./Portrait.css";

import { useState } from "react";

import { isMissingActressPhoto } from "@/helpers/avActressDisplay.ts";

/** 女優照片，填滿外層指定的大小；沒有照片或載入失敗時顯示名字的第一個字 */
export function Portrait({
  name,
  photo,
  className,
}: {
  name: string;
  photo?: string;
  className: string;
}) {
  const [failed, setFailed] = useState<string>();
  const missing = isMissingActressPhoto(photo) || failed === photo;
  return (
    <span className={`portrait ${className}`}>
      {missing ? (
        <span aria-hidden="true">{[...name][0]}</span>
      ) : (
        <img
          alt=""
          decoding="async"
          draggable={false}
          loading="lazy"
          onError={() => setFailed(photo)}
          src={photo}
        />
      )}
    </span>
  );
}
