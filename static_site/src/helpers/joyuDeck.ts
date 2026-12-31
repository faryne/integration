import {
  type DeckCard,
  type DeckReason,
  fetchDeck,
} from "@/apis/av/joyu_deck.ts";
import { fetchAVVideoSearch } from "@/apis/av/video_search.ts";
import { jstDatePlus } from "@/helpers/upcoming.ts";

// 找配菜發牌與理由文案：App 與網站共用，畫面和手勢各自做

/** 隨機發牌時，從最近幾天配信的片裡挑 */
const RECENT_DAYS = 180;

export interface DealtDeck {
  cards: DeckCard[];
  /** 是不是後端照這個帳號發的；沒登入或發牌失敗時是隨機的 */
  personal: boolean;
}

async function randomCards(): Promise<DeckCard[]> {
  const pages = await Promise.all(
    // 發牌時會篩掉不少，多抓一頁才湊得滿一輪
    [1, 2].map((page) =>
      fetchAVVideoSearch(
        { page, shuffle: true, start_date: jstDatePlus(-RECENT_DAYS) },
        // 每輪都要不同的片，不能用快取
        true,
      ),
    ),
  );
  const videos = new Map(
    pages
      .flatMap(({ data }) => data.data ?? [])
      .map((video) => [video.no, video]),
  );
  return [...videos.values()].map((video) => ({
    video,
    reason: { type: "", label: "" },
  }));
}

/** 登入的人照口味發牌，失敗就退回隨機；沒登入一律隨機 */
export async function dealJoyuDeck(signedIn: boolean): Promise<DealtDeck> {
  if (signedIn) {
    try {
      const cards = await fetchDeck();
      if (cards?.length) return { cards, personal: true };
    } catch (e) {
      console.warn("deal deck failed, falling back to random", e);
    }
  }
  return { cards: await randomCards(), personal: false };
}

/** 卡片上的推薦理由；沒有理由時是空字串 */
export function deckReasonText({ type, label }: DeckReason) {
  switch (type) {
    case "follow":
      return `你追蹤的：${label}`;
    case "taste":
      return `合你口味：${label}`;
    case "explore":
      return "換個口味";
    default:
      return "";
  }
}

/** 登入了，但還沒有任何資料可以推薦 */
export const isLearning = ({ cards, personal }: DealtDeck) =>
  personal && cards.every(({ reason }) => reason.type === "");
