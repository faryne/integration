import { beforeEach, expect, it, vi } from "vitest";

import type { Video } from "@/types/av.ts";

import {
  getMark,
  listMarks,
  markAs,
  rate,
  setMark,
  toggleMark,
} from "@app/lib/marks.ts";
import { dealDeck, swipeCard, undoSwipe } from "@app/lib/swipeDeck.ts";

const video = (no: string) =>
  ({
    no,
    maker_no: no,
    thumb: "x",
    title: no,
    actresses: ["x"],
    images: [{}],
  }) as Video;

beforeEach(() => {
  vi.stubGlobal("localStorage", { setItem: () => undefined });
  for (const no of ["a", "b", "c"]) setMark(no, undefined);
});

it("右滑放進想看，復原後拿掉", () => {
  dealDeck([video("a"), video("b")]);
  swipeCard("want");
  expect(getMark("a")?.kind).toBe("want");
  undoSwipe();
  expect(getMark("a")).toBeUndefined();
});

it("左滑不動片單；已在片單裡的不發", () => {
  markAs(video("a"), "watched");
  dealDeck([video("a"), video("b")]);
  swipeCard("skip");
  expect(getMark("b")).toBeUndefined();
  expect(getMark("a")?.kind).toBe("watched");
});

it("同一個按鈕再按一次就取消，評分也是", () => {
  toggleMark(video("a"), "watched");
  rate("a", 4);
  expect(getMark("a")?.rating).toBe(4);
  rate("a", 4);
  expect(getMark("a")?.rating).toBe(0);
  toggleMark(video("a"), "watched");
  expect(getMark("a")).toBeUndefined();
});

it("片單不存劇照", () => {
  markAs(video("a"), "want");
  expect(getMark("a")?.video).not.toHaveProperty("images");
});

it("手機存不進去時不改片單", () => {
  vi.stubGlobal("localStorage", {
    setItem: () => {
      throw new Error("QuotaExceededError");
    },
  });
  markAs(video("a"), "want");
  expect(getMark("a")).toBeUndefined();
});

it("片單新的在前", () => {
  const mark = (no: string, savedAt: number) => ({
    kind: "want" as const,
    rating: 0,
    savedAt,
    video: video(no),
  });
  const list = listMarks({ a: mark("a", 1), b: mark("b", 2) }, "want");
  expect(list.map((item) => item.video.no)).toEqual(["b", "a"]);
});
