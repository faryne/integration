import "./SwipePage.css";

import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";

import { Rack } from "@app/features/shelf/Rack.tsx";
import { SwipeCard } from "@app/features/swipe/SwipeCard.tsx";
import { useAccount } from "@app/lib/account.ts";
import { useMarks } from "@app/lib/marks.ts";
import { goTab, setMeTab } from "@app/lib/navigation.ts";
import {
  claimDeck,
  dealDeck,
  fetchRound,
  nextRound,
  useDeck,
} from "@app/lib/swipeDeck.ts";

/** 標題旁的一句提示 */
const hint = (locked: boolean, learning: boolean) =>
  locked
    ? "登入後會照你的口味配"
    : learning
      ? "多滑幾道，會越來越合口味"
      : "右滑留下，左滑換一道";

export function SwipePage() {
  const account = useAccount();
  const { round, queue, learning } = useDeck();
  const query = useQuery({
    queryKey: ["app/swipe", round],
    queryFn: () => fetchRound(account?.uid),
    // 等登入狀態讀出來，才知道要不要照口味發
    enabled: account !== undefined,
    staleTime: Infinity,
  });
  // 登入的人要等片單讀到（或讀取失敗），才知道哪些片已經在裡面
  const { query: marks, locked, get } = useMarks();
  const ready = locked || marks.isFetched;
  useEffect(() => {
    // 換人就重來；這時手上的牌還是前一個人的，不能發
    if (account === undefined || claimDeck(account?.uid)) return;
    if (query.data && ready && !queue)
      dealDeck(query.data, (no) => get(no) !== undefined);
  });

  return (
    <>
      <header className="swipe-head">
        <h1 className="page-title">找配菜</h1>
        <span className="note">{hint(locked, learning)}</span>
      </header>
      {queue && queue.length > 0 ? (
        <SwipeCard card={queue[0]} next={queue[1]?.video} />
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
