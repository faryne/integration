import "./HomePage.css";

import { useAVActressSearch } from "@/apis/av/actress_search.ts";
import { useActressTopicIndex } from "@/apis/av/actress_topic.ts";
import { useJoyuNewActresses } from "@/apis/av/joyu.ts";
import { feedKey } from "@/apis/av/joyu_me.ts";

import { Icon } from "@app/components/Icon.tsx";
import { Portrait } from "@app/components/Portrait.tsx";
import { PullToRefresh } from "@app/components/PullToRefresh.tsx";
import { useAccount } from "@app/lib/account.ts";
import { goTab, openActress, openActressByName } from "@app/lib/navigation.ts";
import { refreshQueries } from "@app/lib/refresh.ts";
import { searchActressesByTopic, updateSearch } from "@app/lib/search.ts";

import { HomeHero } from "./HomeHero.tsx";
import { HomeVideos } from "./HomeVideos.tsx";

const BIRTHDAY_LIMIT = 5;
const TOPIC_LIMIT = 10;

const openSearch = (segment: "video" | "actress") => {
  updateSearch({ segment });
  goTab("search");
};

export function HomePage() {
  const uid = useAccount()?.uid;
  const refresh = () =>
    refreshQueries(
      { queryKey: ["app/videos"] },
      { queryKey: feedKey(uid) },
      { queryKey: ["av/home/new-actresses"] },
      { queryKey: ["av-actress-topic-index"] },
      // 壽星；這支的 key 把條件放在前面
      { predicate: ({ queryKey }) => queryKey[1] === "av/actress" },
    );
  return (
    <PullToRefresh className="home" onRefresh={refresh}>
      <header className="home-head">
        <h1 className="logo">joyu</h1>
        <button
          className="search-box"
          onClick={() => goTab("search")}
          type="button"
        >
          <Icon name="search" size={19} />
          搜尋女優、番號或片名
        </button>
      </header>
      <HomeHero />
      <button
        className="home-swipe"
        onClick={() => goTab("swipe")}
        type="button"
      >
        <Icon name="bowl" size={32} />
        <span>
          <b>今晚配什麼？</b>
          <span className="mute">左右滑，挑幾道合口味的</span>
        </span>
        <Icon name="arrow" />
      </button>
      <HomeVideos onMore={() => openSearch("video")} />
      <NewActresses />
      <Birthdays />
      <Topics />
    </PullToRefresh>
  );
}

function NewActresses() {
  const actresses = useJoyuNewActresses().data?.actresses ?? [];
  if (actresses.length === 0) return null;
  return (
    <section>
      <div className="section-head">
        <h2>最近有新片的女優</h2>
        <button
          className="btn-text"
          onClick={() => openSearch("actress")}
          type="button"
        >
          全部女優
          <Icon name="arrow" size={17} />
        </button>
      </div>
      <div className="scroll-x home-actresses">
        {actresses.map(({ name, actress }) => (
          <button
            key={name}
            onClick={() =>
              actress ? openActress(actress) : openActressByName(name)
            }
            type="button"
          >
            <Portrait
              className="portrait-card"
              name={name}
              photo={actress?.photo}
            />
            <b className="ellipsis">{name}</b>
          </button>
        ))}
      </div>
    </section>
  );
}

/** 今天到月底的壽星 */
function Birthdays() {
  const now = new Date();
  const query = useAVActressSearch({
    page: 1,
    birth_month: now.getMonth() + 1,
    birth_day: now.getDate(),
  });
  const actresses = query.data?.data?.data?.slice(0, BIRTHDAY_LIMIT) ?? [];
  if (actresses.length === 0) return null;
  return (
    <section>
      <div className="section-head">
        <h2>接下來的生日</h2>
      </div>
      {actresses.map((actress) => (
        <button
          className="person-row"
          key={`${actress.domain}:${actress.aid}`}
          onClick={() => openActress(actress)}
          type="button"
        >
          <Portrait
            className="portrait-m"
            name={actress.name}
            photo={actress.photo}
          />
          <span className="grow">{actress.name}</span>
          <span className="mute">
            {actress.birth_month} 月 {actress.birth_day} 日
          </span>
        </button>
      ))}
    </section>
  );
}

/** 人數最多的幾個主題；完整清單在搜尋的篩選裡 */
function Topics() {
  const groups = useActressTopicIndex().data?.groups ?? [];
  const topics = groups
    .flatMap((group) => group.topics)
    .sort((a, b) => b.count - a.count)
    .slice(0, TOPIC_LIMIT);
  if (topics.length === 0) return null;
  return (
    <section>
      <div className="section-head">
        <h2>女優主題</h2>
      </div>
      <div className="wrap">
        {topics.map(({ slug, label, file }) => (
          <button
            className="pill"
            key={slug}
            onClick={() => searchActressesByTopic({ file, label })}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>
    </section>
  );
}
