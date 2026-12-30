import "./StillViewer.css";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import type { Video } from "@/types/av.ts";

import { Icon } from "@app/components/Icon.tsx";
import { useBackHandler } from "@app/lib/backButton.ts";

/** 滿版看劇照：左右滑換張，下面一排縮圖可以直接跳 */
export function StillViewer({
  stills,
  initial,
  onClose,
}: {
  stills: Video["images"];
  initial: number;
  onClose: () => void;
}) {
  const pager = useRef<HTMLDivElement>(null);
  const thumbs = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(initial);
  useBackHandler(true, onClose);

  const jump = (i: number) => {
    const el = pager.current!;
    el.scrollLeft = i * el.clientWidth;
  };
  useLayoutEffect(() => jump(initial), [initial]);
  useEffect(() => {
    thumbs.current?.children[index]?.scrollIntoView({
      inline: "center",
      block: "nearest",
    });
  }, [index]);

  // 掛在最外層，不受抽屜位移影響；React 的事件仍會傳給抽屜，所以擋下來，不然會被當成拖曳抽屜
  return createPortal(
    <div
      aria-label="劇照"
      className="viewer"
      onPointerDown={(e) => e.stopPropagation()}
      role="dialog"
    >
      <div className="viewer-head">
        <button
          aria-label="關閉劇照"
          className="icon-btn"
          onClick={onClose}
          type="button"
        >
          <Icon name="close" />
        </button>
        <b>
          {index + 1} / {stills.length}
        </b>
        <span className="icon-btn" />
      </div>
      <div
        className="viewer-pager"
        onScroll={({ currentTarget: el }) =>
          setIndex(Math.round(el.scrollLeft / el.clientWidth))
        }
        ref={pager}
      >
        {stills.map(({ preview }, i) => (
          <div key={preview}>
            {/* 只載入前後一張 */}
            {Math.abs(i - index) <= 1 && (
              <img alt={`劇照 ${i + 1}`} draggable={false} src={preview} />
            )}
          </div>
        ))}
      </div>
      <div className="viewer-thumbs" ref={thumbs}>
        {stills.map(({ thumb }, i) => (
          <button
            aria-label={`跳到劇照 ${i + 1}`}
            aria-pressed={i === index}
            key={thumb}
            onClick={() => jump(i)}
            type="button"
          >
            <img alt="" draggable={false} loading="lazy" src={thumb} />
          </button>
        ))}
      </div>
    </div>,
    document.body,
  );
}
