import { useState } from "react";

import type { MarkedVideo } from "@/apis/av/joyu_marks.ts";
import { isUpcoming } from "@/helpers/upcoming.ts";
import type { Video } from "@/types/av.ts";

import { LoadMore } from "@app/components/LoadMore.tsx";
import { LoginEmpty } from "@app/components/LoginPrompt.tsx";
import { Pill } from "@app/components/Pill.tsx";
import { Shelf } from "@app/features/shelf/Shelves.tsx";
import {
  type MarkKind,
  useMarkedList,
  useMarks,
  useSaveMark,
} from "@app/lib/marks.ts";
import { goTab, useTab } from "@app/lib/navigation.ts";

/** 片單：想看的分成可以看了、等配信；看過的依評分分開 */
export function MarkList() {
  const [kind, setKind] = useState<MarkKind>("want");
  const { query, locked, marks, get } = useMarks();
  const list = useMarkedList(kind, useTab() === "me");
  if (locked)
    return (
      <LoginEmpty
        note="想看和看過的片會收在這裡。"
        title="登入後才能使用片單"
      />
    );
  if (!query.data)
    return (
      <LoadMore
        query={{ ...query, hasNextPage: false, fetchNextPage: query.refetch }}
      />
    );

  const countOf = (status: MarkKind) =>
    marks.filter((mark) => mark.status === status).length;
  // 剛移出片單的馬上拿掉，不用等清單重抓
  const rows = (
    list.data?.pages.flatMap((page) => page.data ?? []) ?? []
  ).filter(({ mark }) => get(mark.no)?.status === kind);
  const found = rows.filter(
    (row): row is MarkedVideo & { video: Video } => row.video !== null,
  );
  const shelves =
    kind === "want"
      ? [
          {
            label: "可以看了",
            videos: found.filter(({ video }) => !isUpcoming(video)),
          },
          {
            label: "等配信",
            videos: found.filter(({ video }) => isUpcoming(video)),
          },
        ]
      : [5, 4, 3, 2, 1, 0].map((stars) => ({
          label: stars ? `${stars} 星` : "還沒評分",
          videos: found.filter(({ mark }) => get(mark.no)?.rating === stars),
        }));

  return (
    <>
      <div className="wrap">
        <Pill
          label={`想看 ${countOf("want")}`}
          onClick={() => setKind("want")}
          selected={kind === "want"}
        />
        <Pill
          label={`看過 ${countOf("watched")}`}
          onClick={() => setKind("watched")}
          selected={kind === "watched"}
        />
      </div>
      {shelves.map(
        ({ label, videos }) =>
          videos.length > 0 && (
            <Shelf
              id={`marks/${kind}/${label}`}
              key={label}
              label={label}
              videos={videos.map(({ video }) => video)}
            />
          ),
      )}
      <Removed
        nos={rows.filter((row) => !row.video).map((row) => row.mark.no)}
      />
      {countOf(kind) === 0 ? (
        <div className="empty">
          <p>{kind === "want" ? "還沒有想看的片" : "還沒有看過的片"}</p>
          <button
            className="btn btn-line"
            onClick={() => goTab("swipe")}
            type="button"
          >
            去找配菜
          </button>
        </div>
      ) : (
        <LoadMore query={list} />
      )}
    </>
  );
}

/** 資料已經不在的片只剩番號，可以從片單移除 */
function Removed({ nos }: { nos: string[] }) {
  const { canSave, save } = useSaveMark();
  if (nos.length === 0) return null;
  return (
    <section>
      <div className="shelf-head">
        <h2>找不到資料</h2>
        <span className="mute">{nos.length} 部</span>
      </div>
      {nos.map((no) => (
        <div className="person-row" key={no}>
          <span className="grow">{no.toUpperCase()}</span>
          <button
            className="btn-text"
            onClick={() => {
              if (canSave("移除片單")) save(no, null);
            }}
            type="button"
          >
            移除
          </button>
        </div>
      ))}
    </section>
  );
}
