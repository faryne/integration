import { useState } from "react";

import { isUpcoming } from "@/helpers/upcoming.ts";

import { Pill } from "@app/components/Pill.tsx";
import { Shelf } from "@app/features/shelf/Shelves.tsx";
import { listMarks, type MarkKind, useMarks } from "@app/lib/marks.ts";
import { goTab } from "@app/lib/navigation.ts";

/** 片單：想看的分成可以看了、等配信；看過的依評分分開 */
export function MarkList() {
  const [kind, setKind] = useState<MarkKind>("want");
  const marks = useMarks();
  const want = listMarks(marks, "want");
  const watched = listMarks(marks, "watched");
  const shelves =
    kind === "want"
      ? [
          {
            label: "可以看了",
            marks: want.filter(({ video }) => !isUpcoming(video)),
          },
          {
            label: "等配信",
            marks: want.filter(({ video }) => isUpcoming(video)),
          },
        ]
      : [5, 4, 3, 2, 1, 0].map((stars) => ({
          label: stars ? `${stars} 星` : "還沒評分",
          marks: watched.filter(({ rating }) => rating === stars),
        }));

  return (
    <>
      <div className="wrap">
        <Pill
          label={`想看 ${want.length}`}
          onClick={() => setKind("want")}
          selected={kind === "want"}
        />
        <Pill
          label={`看過 ${watched.length}`}
          onClick={() => setKind("watched")}
          selected={kind === "watched"}
        />
      </div>
      {shelves.map(
        ({ label, marks }) =>
          marks.length > 0 && (
            <Shelf
              id={`marks/${kind}/${label}`}
              key={label}
              label={label}
              videos={marks.map(({ video }) => video)}
            />
          ),
      )}
      {(kind === "want" ? want : watched).length === 0 && (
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
      )}
    </>
  );
}
