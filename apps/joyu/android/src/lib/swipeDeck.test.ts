import { expect, it } from "vitest";

import type { JoyuFollowItem } from "@/apis/av/joyu_me.ts";
import type { Video } from "@/types/av.ts";

import { followVideos } from "@app/lib/follows.ts";
import { rated, toggled } from "@app/lib/marks.ts";
import {
  claimDeck,
  dealDeck,
  swipeCard,
  undoSwipe,
} from "@app/lib/swipeDeck.ts";

const video = (no: string) =>
  ({ no, maker_no: no, thumb: "x", title: no, actresses: ["x"] }) as Video;

const dealt = (...nos: string[]) => ({
  cards: nos.map((no) => ({
    video: video(no),
    reason: { type: "taste" as const, label: no },
  })),
  personal: true,
});

it("復原會回傳滑之前的片單狀態", () => {
  dealDeck(dealt("a", "b"), () => false);
  swipeCard("want", { status: "watched", rating: 4 });
  expect(undoSwipe()).toMatchObject({
    choice: "want",
    previous: { status: "watched", rating: 4 },
    video: { no: "a" },
    reason: { type: "taste", label: "a" },
  });
  expect(undoSwipe()).toBeUndefined();
});

it("已在片單裡的不發", () => {
  dealDeck(dealt("a", "b"), (no) => no === "a");
  swipeCard("skip");
  expect(undoSwipe()?.video.no).toBe("b");
});

it("同一個按鈕再按一次就取消，評分也是", () => {
  expect(toggled(undefined, "want")).toEqual({ status: "want", rating: 0 });
  expect(toggled({ status: "watched", rating: 4 }, "watched")).toBeNull();
  expect(rated({ status: "watched", rating: 3 }, 4).rating).toBe(4);
  expect(rated({ status: "watched", rating: 4 }, 4).rating).toBe(0);
});

it("追蹤的網址參數轉回影片條件", () => {
  const item = (search_query: string) => ({ search_query }) as JoyuFollowItem;
  expect(followVideos(item("actress=%E6%B2%B3%E5%8C%97&xcity_id=12"))).toEqual({
    actress: ["河北"],
    xcity_id: "12",
  });
  expect(followVideos(item("tag=a&tag=b&keyword=x"))).toEqual({
    tag: ["a", "b"],
    keyword: "x",
  });
});

it("登入後接著滑同一輪，換人就重來、不能復原前一個人的", () => {
  claimDeck(undefined);
  dealDeck(dealt("a", "b"), () => false);
  swipeCard("skip");
  expect(claimDeck("A")).toBe(false);
  expect(undoSwipe()?.video.no).toBe("a");
  swipeCard("want");
  expect(claimDeck("B")).toBe(true);
  expect(undoSwipe()).toBeUndefined();
  dealDeck(dealt("c"), () => false);
  swipeCard("want");
  expect(claimDeck(undefined)).toBe(true);
  expect(undoSwipe()).toBeUndefined();
});
