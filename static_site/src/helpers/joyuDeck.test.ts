import { beforeEach, expect, it, vi } from "vitest";

import { fetchDeck } from "@/apis/av/joyu_deck.ts";
import { fetchAVVideoSearch } from "@/apis/av/video_search.ts";

import { dealJoyuDeck, deckReasonText, isLearning } from "./joyuDeck.ts";

vi.mock("@/apis/av/joyu_deck.ts", () => ({ fetchDeck: vi.fn() }));
vi.mock("@/apis/av/video_search.ts", () => ({ fetchAVVideoSearch: vi.fn() }));

const card = (no: string, type: string) =>
  ({ video: { no }, reason: { type, label: "x" } }) as never;

beforeEach(() => {
  vi.resetAllMocks();
  // 兩頁隨機可能重複
  vi.mocked(fetchAVVideoSearch).mockResolvedValue({
    data: { data: [{ no: "r1" }, { no: "r2" }] },
  } as never);
});

it("沒登入就隨機，不去問後端", async () => {
  const deck = await dealJoyuDeck(false);
  expect(fetchDeck).not.toHaveBeenCalled();
  expect(deck.personal).toBe(false);
  expect(deck.cards.map(({ video }) => video.no)).toEqual(["r1", "r2"]);
  expect(isLearning(deck)).toBe(false);
});

it("登入後用後端發的牌；都沒有理由代表還在學", async () => {
  vi.mocked(fetchDeck).mockResolvedValueOnce([card("a", "taste")]);
  const deck = await dealJoyuDeck(true);
  expect(deck.cards.map(({ video }) => video.no)).toEqual(["a"]);
  expect(isLearning(deck)).toBe(false);
  vi.mocked(fetchDeck).mockResolvedValueOnce([card("a", "")]);
  expect(isLearning(await dealJoyuDeck(true))).toBe(true);
});

it("發牌失敗退回隨機", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.mocked(fetchDeck).mockRejectedValueOnce(new Error("offline"));
  const deck = await dealJoyuDeck(true);
  expect(deck.personal).toBe(false);
  expect(deck.cards).toHaveLength(2);
});

it("理由文案", () => {
  expect(deckReasonText({ type: "follow", label: "某女優" })).toBe(
    "你追蹤的：某女優",
  );
  expect(deckReasonText({ type: "taste", label: "OL" })).toBe("合你口味：OL");
  expect(deckReasonText({ type: "explore", label: "" })).toBe("換個口味");
  expect(deckReasonText({ type: "", label: "" })).toBe("");
});
