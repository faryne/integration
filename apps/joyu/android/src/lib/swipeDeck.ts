import type { Video } from "@/types/av.ts";

import type { Mark } from "@app/lib/marks.ts";
import { flushSignals } from "@app/lib/signals.ts";
import { createStore } from "@app/lib/store.ts";
import { makerNo } from "@app/lib/video.ts";

export type SwipeChoice = "want" | "skip";

interface Swiped {
  video: Video;
  choice: SwipeChoice;
  /** 滑之前的片單狀態，復原時放回去 */
  previous?: Mark;
}

interface Deck {
  /** 第幾輪；換一輪就重新抓一批 */
  round: number;
  queue: Video[] | null;
  done: Swiped[];
}

/** 一輪幾道 */
export const ROUND_SIZE = 15;

const deck = createStore<Deck>({ round: 0, queue: null, done: [] });
export const useDeck = deck.use;

/** 發牌：只留有封面、有出演名單、能播放、還沒進片單的 */
export function dealDeck(videos: Video[], isMarked: (no: string) => boolean) {
  const queue = videos
    .filter(
      (video) =>
        video.thumb &&
        video.actresses?.some(Boolean) &&
        makerNo(video) &&
        !isMarked(video.no),
    )
    .slice(0, ROUND_SIZE);
  deck.set({ ...deck.get(), queue, done: [] });
}

export function nextRound() {
  void flushSignals();
  deck.set({ round: deck.get().round + 1, queue: null, done: [] });
}

export function swipeCard(choice: SwipeChoice, previous?: Mark) {
  const { queue, done, round } = deck.get();
  const video = queue?.[0];
  if (!video) return;
  deck.set({
    round,
    queue: queue.slice(1),
    done: [...done, { video, choice, previous }],
  });
}

/** 回上一張；回傳那一張的紀錄，讓呼叫端把片單改回去 */
export function undoSwipe() {
  const { queue, done, round } = deck.get();
  const last = done.at(-1);
  if (!last || !queue) return;
  deck.set({ round, queue: [last.video, ...queue], done: done.slice(0, -1) });
  return last;
}
