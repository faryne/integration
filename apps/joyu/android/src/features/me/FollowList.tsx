import { Portrait } from "@app/components/Portrait.tsx";
import { Rack } from "@app/features/shelf/Rack.tsx";
import {
  actressKey,
  type Follow,
  listFollows,
  useFollows,
} from "@app/lib/follows.ts";
import { goTab, openActress } from "@app/lib/navigation.ts";
import { useVideos, worksOf } from "@app/lib/queries.ts";
import { updateSearch } from "@app/lib/search.ts";
import { useInView } from "@app/lib/useInView.ts";

/** 每位追蹤的女優一排最新作品 */
export function FollowList() {
  const follows = listFollows(useFollows());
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
    <FollowShelf follow={follow} key={actressKey(follow)} />
  ));
}

function FollowShelf({ follow }: { follow: Follow }) {
  const [ref, seen] = useInView<HTMLElement>(true);
  const query = useVideos(worksOf(follow), seen);
  const videos = query.data?.data ?? [];
  return (
    <section ref={ref}>
      <button
        className="follow-head"
        onClick={() => openActress(follow)}
        type="button"
      >
        <Portrait
          className="portrait-m"
          name={follow.name}
          photo={follow.photo}
        />
        <b>{follow.name}</b>
        <span className="mute">
          {query.data && `${query.data.total} 部作品`}
        </span>
      </button>
      {videos.length > 0 ? (
        <Rack
          id={`follow/${actressKey(follow)}`}
          label={follow.name}
          videos={videos}
        />
      ) : (
        <p className="rack-waiting">
          {query.isSuccess
            ? "還沒有作品資料"
            : query.isError
              ? "載入失敗"
              : "載入中"}
        </p>
      )}
    </section>
  );
}
