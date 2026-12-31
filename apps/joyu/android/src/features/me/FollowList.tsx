import type { FollowKind, JoyuFollowItem } from "@/apis/av/joyu_me.ts";

import { Icon } from "@app/components/Icon.tsx";
import { LoadMore } from "@app/components/LoadMore.tsx";
import { LoginEmpty } from "@app/components/LoginPrompt.tsx";
import { Portrait } from "@app/components/Portrait.tsx";
import { Rack } from "@app/features/shelf/Rack.tsx";
import { useAccount } from "@app/lib/account.ts";
import { followVideos, useFollow, useFollowFeed } from "@app/lib/follows.ts";
import { goTab, openActress, openActressByName } from "@app/lib/navigation.ts";
import { useVideos } from "@app/lib/queries.ts";
import { updateSearch } from "@app/lib/search.ts";
import { useInView } from "@app/lib/useInView.ts";

/** 在網站上也能追蹤女優以外的東西 */
const kindLabels: Record<Exclude<FollowKind, "actress">, string> = {
  maker: "發售商",
  label: "品牌",
  series: "系列",
  director: "監督",
  tag: "標籤",
  search: "搜尋條件",
};

/** 帳號裡的每筆追蹤一排最新作品，最近有新片的在前 */
export function FollowList() {
  const account = useAccount();
  const feed = useFollowFeed();
  if (account === null)
    return (
      <LoginEmpty
        note="追蹤的女優和她們的新片會排在這裡。"
        title="登入後才能追蹤女優"
      />
    );
  if (!feed.data)
    return (
      <LoadMore
        query={{ ...feed, hasNextPage: false, fetchNextPage: feed.refetch }}
      />
    );
  const follows = [...feed.data.sections, ...feed.data.quiet];
  if (follows.length === 0)
    return (
      <div className="empty">
        <p>還沒有追蹤任何女優</p>
        <button
          className="btn btn-line"
          onClick={() => {
            updateSearch({ segment: "actress" });
            goTab("search");
          }}
          type="button"
        >
          去找女優
        </button>
      </div>
    );
  return follows.map((follow) => (
    <FollowShelf follow={follow} key={`${follow.kind}/${follow.value}`} />
  ));
}

function FollowShelf({ follow }: { follow: JoyuFollowItem }) {
  const { kind, value, label, missing } = follow;
  const [ref, seen] = useInView<HTMLElement>(true);
  const query = useVideos(followVideos(follow), seen && !missing);
  const videos = query.data?.data ?? [];
  return (
    <section ref={ref}>
      <FollowHead
        follow={follow}
        note={query.data && `${query.data.total} 部作品`}
      />
      {videos.length > 0 ? (
        <Rack id={`follow/${kind}/${value}`} label={label} videos={videos} />
      ) : (
        <p className="rack-waiting">
          {missing
            ? "這位女優的資料已經移除"
            : query.isSuccess
              ? "還沒有作品資料"
              : query.isError
                ? "載入失敗"
                : "載入中"}
        </p>
      )}
    </section>
  );
}

function FollowHead({
  follow,
  note,
}: {
  follow: JoyuFollowItem;
  note?: string;
}) {
  const { kind, label, actress, missing } = follow;
  if (kind === "actress" && !missing)
    return (
      <button
        className="follow-head"
        onClick={() =>
          actress ? openActress(actress) : openActressByName(label)
        }
        type="button"
      >
        <Portrait className="portrait-m" name={label} photo={actress?.photo} />
        <b>{label}</b>
        <span className="mute">{note}</span>
      </button>
    );
  return (
    <div className="follow-head">
      <b className="ellipsis">{label || "找不到這位女優"}</b>
      <span className="mute">
        {[kind !== "actress" && kindLabels[kind], note]
          .filter(Boolean)
          .join("・")}
      </span>
      <Unfollow follow={follow} />
    </div>
  );
}

/** 沒有女優頁可以打開的，直接在這裡取消追蹤 */
function Unfollow({ follow }: { follow: JoyuFollowItem }) {
  const { following, toggle } = useFollow(follow);
  return (
    <button
      aria-label="追蹤"
      aria-pressed={following}
      className="icon-btn"
      onClick={toggle}
      type="button"
    >
      <Icon filled={following} name="heart" />
    </button>
  );
}
