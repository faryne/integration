import type { Video } from "@/types/av.ts";

import { getMark, type Mark, markAs, setMark } from "@app/lib/marks.ts";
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
export function dealDeck(videos: Video[]) {
  const queue = videos
    .filter(
      (video) =>
        video.thumb &&
        video.actresses?.some(Boolean) &&
        makerNo(video) &&
        !getMark(video.no),
    )
    .slice(0, ROUND_SIZE);
  deck.set({ ...deck.get(), queue, done: [] });
}

export const nextRound = () =>
  deck.set({ round: deck.get().round + 1, queue: null, done: [] });

export function swipeCard(choice: SwipeChoice) {
  const { queue, done, round } = deck.get();
  const video = queue?.[0];
  if (!video) return;
  const previous = getMark(video.no);
  if (choice === "want") markAs(video, "want");
  deck.set({
    round,
    queue: queue.slice(1),
    done: [...done, { video, choice, previous }],
  });
}

export function undoSwipe() {
  const { queue, done, round } = deck.get();
  const last = done.at(-1);
  if (!last || !queue) return;
  if (last.choice === "want") setMark(last.video.no, last.previous);
  deck.set({ round, queue: [last.video, ...queue], done: done.slice(0, -1) });
}
