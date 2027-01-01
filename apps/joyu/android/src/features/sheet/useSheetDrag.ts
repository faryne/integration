import {
  type PointerEvent,
  type RefObject,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { closeSheet } from "@app/lib/navigation.ts";

/** 半開時露出的高度：剛好放得下外盒、片名、出演與按鈕 */
const HALF_VISIBLE = 548;

interface Start {
  x: number;
  y: number;
  /** 從把手開始拖的話，內容捲到哪裡都可以拉 */
  handle: boolean;
  locked: boolean;
}

/**
 * 抽屜的拖曳：半開 ⇄ 全開 ⇄ 關閉。
 * 拖曳中只改 CSS 變數（--y 位置、--open 全開程度 0～1），不重畫 React，外盒掀蓋也跟著 --open 走
 */
export function useSheetDrag(scroller: RefObject<HTMLElement | null>) {
  const root = useRef<HTMLDivElement>(null);
  const start = useRef<Start | null>(null);
  const [full, setFullState] = useState(false);
  const [closing, setClosing] = useState(false);

  const place = useCallback((y: number, dragging: boolean) => {
    const el = root.current;
    if (!el) return;
    const half = halfOffset(el);
    el.style.setProperty("--y", `${y}px`);
    el.style.setProperty("--open", String(clamp01(1 - y / half)));
    el.style.setProperty(
      "--dim",
      String(clamp01((el.clientHeight - y) / (el.clientHeight - half))),
    );
    el.classList.toggle("dragging", dragging);
  }, []);

  // 停下來的位置；轉螢幕或分割視窗改變高度時也要重算
  useLayoutEffect(() => {
    const el = root.current!;
    const settle = () =>
      place(closing ? el.clientHeight : full ? 0 : halfOffset(el), false);
    settle();
    window.addEventListener("resize", settle);
    return () => window.removeEventListener("resize", settle);
  }, [full, closing, place]);

  const close = useCallback(() => {
    setClosing(true);
    setTimeout(closeSheet, 220);
  }, []);

  const setFull = useCallback(
    (next: boolean) => {
      if (!next && scroller.current) scroller.current.scrollTop = 0;
      setFullState(next);
      const el = root.current;
      // 狀態沒變時不會觸發上面的 effect，要自己彈回去
      if (el) place(next ? 0 : halfOffset(el), false);
    },
    [place, scroller],
  );

  const drag = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      const handle = (e.target as Element).closest(".sheet-handle") !== null;
      start.current = { x: e.clientX, y: e.clientY, handle, locked: false };
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const from = start.current;
      if (!from || closing) return;
      if (e.pointerType === "mouse" && !e.buttons) {
        start.current = null;
        setFull(full);
        return;
      }
      const dx = e.clientX - from.x;
      const dy = e.clientY - from.y;
      if (!from.locked) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        const atTop = (scroller.current?.scrollTop ?? 0) <= 0;
        const canDrag = !full || from.handle || (dy > 0 && atTop);
        if (Math.abs(dx) > Math.abs(dy) || !canDrag) {
          start.current = null;
          return;
        }
        from.locked = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      const base = full ? 0 : halfOffset(root.current!);
      place(Math.max(0, base + dy), true);
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const from = start.current;
      start.current = null;
      if (!from?.locked) return;
      const dy = e.clientY - from.y;
      const far = root.current!.clientHeight * 0.55;
      if (dy > (full ? far : 90)) close();
      else setFull(full ? dy < 90 : dy < -60);
    },
    onPointerCancel: () => {
      const locked = start.current?.locked;
      start.current = null;
      if (locked) setFull(full);
    },
  };

  return { root, full, setFull, closing, close, drag };
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

const halfOffset = (el: HTMLElement) =>
  Math.max(72, el.clientHeight - HALF_VISIBLE);
