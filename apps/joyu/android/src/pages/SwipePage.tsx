import "./SwipePage.css";

import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";

import { fetchAVVideoSearch } from "@/apis/av/video_search.ts";
import { jstDatePlus } from "@/helpers/upcoming.ts";

import { Rack } from "@app/features/shelf/Rack.tsx";
import { SwipeCard } from "@app/features/swipe/SwipeCard.tsx";
import { uniqueVideos } from "@app/lib/calendar.ts";
import { useMarks } from "@app/lib/marks.ts";
import { goTab, setMeTab } from "@app/lib/navigation.ts";
import { dealDeck, nextRound, useDeck } from "@app/lib/swipeDeck.ts";

/** 從最近幾天配信的片裡隨機挑 */
const RECENT_DAYS = 180;

const fetchRandom = (page: number) =>
  fetchAVVideoSearch(
    { page, shuffle: true, start_date: jstDatePlus(-RECENT_DAYS) },
    // 每輪都要不同的片，不能用快取
    true,
  );

export function SwipePage() {
  const { round, queue } = useDeck();
  const query = useQuery({
    queryKey: ["app/swipe", round],
    // 發牌時會篩掉不少，多抓一頁才湊得滿一輪
    queryFn: async () => {
      const pages = await Promise.all([1, 2].map(fetchRandom));
      return uniqueVideos(pages.flatMap(({ data }) => data.data ?? []));
    },
    staleTime: Infinity,
  });
  // 登入的人要等片單讀到（或讀取失敗），才知道哪些片已經在裡面
  const { query: marks, locked, get } = useMarks();
  const ready = locked || marks.isFetched;
  useEffect(() => {
    if (query.data && ready && !queue)
      dealDeck(query.data, (no) => get(no) !== undefined);
  });

  return (
    <>
      <header className="swipe-head">
        <h1 className="page-title">找配菜</h1>
        <span className="note">
          {locked ? "登入後才能右滑留下" : "右滑留下，左滑換一道"}
        </span>
      </header>
      {queue && queue.length > 0 ? (
        <SwipeCard next={queue[1]} video={queue[0]} />
      ) : queue ? (
        <RoundSummary />
      ) : (
        <div className="empty">
          {query.isError ? (
            <button
              className="btn btn-line"
              onClick={() => void query.refetch()}
              type="button"
            >
              再試一次
            </button>
          ) : (
            <span className="loading">備菜中</span>
          )}
        </div>
      )}
    </>
  );
}

/** 一輪滑完：留下的排成片架 */
function RoundSummary() {
  const { done, round } = useDeck();
  const wants = done
    .filter(({ choice }) => choice === "want")
    .map(({ video }) => video);
  return (
    <div className="scroll swipe-summary">
      <div>
        <h2>這輪配好了</h2>
        <p className="note">
          試了 {done.length} 道，留下 {wants.length} 道
          {wants.length > 0 && "，都放進想看了"}。
        </p>
      </div>
      {wants.length > 0 && (
        <Rack id={`swipe/${round}`} label="這輪留下的" videos={wants} />
      )}
      <button className="btn btn-fill" onClick={nextRound} type="button">
        再配一輪
      </button>
      <button
        className="btn btn-line"
        onClick={() => {
          setMeTab("marks");
          goTab("me");
        }}
        type="button"
      >
        看我的片單
      </button>
    </div>
  );
}
