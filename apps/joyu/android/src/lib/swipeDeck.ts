import { MARKS_SAVE_KEY } from "@/apis/av/joyu_marks.ts";
import type { DeckCard } from "@/apis/av/joyu_deck.ts";
import {
  type DealtDeck,
  dealJoyuDeck,
  isLearning,
} from "@/helpers/joyuDeck.ts";

import type { Mark } from "@app/lib/marks.ts";
import { queryClient } from "@app/lib/queryClient.ts";
import { flushSignals } from "@app/lib/signals.ts";
import { createStore } from "@app/lib/store.ts";
import { makerNo } from "@app/lib/video.ts";

export type SwipeChoice = "want" | "skip";

interface Swiped extends DeckCard {
  choice: SwipeChoice;
  /** 滑之前的片單狀態，復原時放回去 */
  previous?: Mark;
}

interface Deck {
  /** 這一輪是誰的；沒登入時發的牌，登入後就歸那個人 */
  owner?: string;
  /** 第幾輪；換一輪就重新抓一批 */
  round: number;
  queue: DeckCard[] | null;
  done: Swiped[];
  /** 登入了但還沒有資料可以推薦 */
  learning: boolean;
}

/** 一輪幾道 */
export const ROUND_SIZE = 15;
/** 發牌前最多等剛才的動作送出多久 */
const SETTLE_MS = 3000;

const empty = { queue: null, done: [], learning: false };
const deck = createStore<Deck>({ round: 0, ...empty });
export const useDeck = deck.use;

/** 剛才滑的都存好了再發牌，否則最後幾張不會算進口味；網路太慢就不等 */
async function settle() {
  const marksSaved = new Promise<void>((resolve) => {
    const cache = queryClient.getMutationCache();
    const saving = () =>
      queryClient.isMutating({ mutationKey: MARKS_SAVE_KEY });
    if (!saving()) return resolve();
    const stop = cache.subscribe(() => {
      if (saving()) return;
      stop();
      resolve();
    });
  });
  await Promise.race([
    Promise.all([marksSaved, flushSignals()]),
    new Promise((resolve) => setTimeout(resolve, SETTLE_MS)),
  ]);
}

export async function fetchRound(owner?: string) {
  if (owner) await settle();
  return dealJoyuDeck(owner);
}

/**
 * 登入狀態變了：沒登入時發的牌留著繼續滑，登入後歸那個人；
 * 換成別人（或登出）就整輪重來並回傳 true，免得看到或復原前一個人的動作
 */
export function claimDeck(uid?: string) {
  const { owner } = deck.get();
  if (owner === uid) return false;
  if (owner) nextRound();
  deck.set({ ...deck.get(), owner: uid });
  return Boolean(owner);
}

/** 發牌：只留有封面、有出演名單、能播放、還沒進片單的 */
export function dealDeck(dealt: DealtDeck, isMarked: (no: string) => boolean) {
  const queue = dealt.cards
    .filter(
      ({ video }) =>
        video.thumb &&
        video.actresses?.some(Boolean) &&
        makerNo(video) &&
        !isMarked(video.no),
    )
    .slice(0, ROUND_SIZE);
  deck.set({ ...deck.get(), queue, done: [], learning: isLearning(dealt) });
}

export function nextRound() {
  const { round, owner } = deck.get();
  deck.set({ round: round + 1, owner, ...empty });
}

export function swipeCard(choice: SwipeChoice, previous?: Mark) {
  const { queue, done, ...rest } = deck.get();
  const card = queue?.[0];
  if (!card) return;
  deck.set({
    ...rest,
    queue: queue.slice(1),
    done: [...done, { ...card, choice, previous }],
  });
}

/** 回上一張；回傳那一張的紀錄，讓呼叫端把片單改回去 */
export function undoSwipe() {
  const { queue, done, ...rest } = deck.get();
  const last = done.at(-1);
  if (!last || !queue) return;
  const { video, reason } = last;
  deck.set({
    ...rest,
    queue: [{ video, reason }, ...queue],
    done: done.slice(0, -1),
  });
  return last;
}
