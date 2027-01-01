import "./Sheet.css";

import { useEffect, useRef, useState } from "react";

import { Icon } from "@app/components/Icon.tsx";
import { ActressSheet } from "@app/features/actress/ActressSheet.tsx";
import { VideoSheet } from "@app/features/video/VideoSheet.tsx";
import { useBackHandler } from "@app/lib/backButton.ts";
import { popSheet, useSheetStack } from "@app/lib/navigation.ts";

import { useSheetDrag } from "./useSheetDrag.ts";

/** 從下方滑出的抽屜；沒有內容時不存在 */
export function SheetHost() {
  const open = useSheetStack().length > 0;
  return open && <Sheet />;
}

/** 作品與女優共用同一個抽屜，一層層往上疊；底下幾層留著，回上一層時還在原本的位置 */
function Sheet() {
  const stack = useSheetStack();
  const top = stack.at(-1)!;
  const scroller = useRef<HTMLDivElement | null>(null);
  const { root, full, setFull, closing, close, drag } = useSheetDrag(scroller);
  // 捲到最上面時往下拉是收抽屜，其他時候是捲內容；touch-action 要在碰到螢幕前就決定好
  const [atTop, setAtTop] = useState(true);
  useEffect(() => setAtTop((scroller.current?.scrollTop ?? 0) <= 0), [top.id]);
  const back = () => (stack.length > 1 ? popSheet() : close());
  useBackHandler(true, back);

  return (
    <div className="sheet-root" ref={root}>
      <button
        aria-label="關閉抽屜"
        className="sheet-scrim"
        onClick={close}
        type="button"
      />
      <div
        aria-label={top.kind === "video" ? "影片資料" : "女優資料"}
        className={`sheet ${full ? "sheet-full" : ""}`}
        role="dialog"
        {...drag}
      >
        <div className="sheet-handle">
          {stack.length > 1 ? (
            <button
              aria-label="回上一個"
              className="icon-btn"
              onClick={popSheet}
              type="button"
            >
              <Icon name="back" />
            </button>
          ) : (
            <span className="icon-btn" />
          )}
          <button
            aria-label={full ? "縮回半開" : "拉到全開"}
            className="sheet-grip"
            onClick={() => setFull(!full)}
            type="button"
          />
          <button
            aria-label="關閉"
            className="icon-btn"
            onClick={close}
            type="button"
          >
            <Icon name="close" />
          </button>
        </div>
        {stack.map((entry) => (
          <div
            className={`sheet-body ${atTop ? "at-top" : ""}`}
            hidden={entry !== top}
            key={entry.id}
            onScroll={(e) => {
              if (e.target === scroller.current)
                setAtTop(scroller.current.scrollTop <= 0);
            }}
            ref={
              entry === top
                ? (el) => {
                    scroller.current = el;
                  }
                : undefined
            }
          >
            {entry.kind === "video" ? (
              <VideoSheet
                active={entry === top && !closing}
                full={full}
                initial={entry.video}
                setFull={setFull}
              />
            ) : (
              <ActressSheet initial={entry.actress} name={entry.name} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
