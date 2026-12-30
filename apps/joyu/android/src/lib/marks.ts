import { showSaveError } from "@app/lib/snack.ts";
import { createSavedStore } from "@app/lib/store.ts";
import type { AppVideo } from "@app/lib/video.ts";

export type MarkKind = "want" | "watched";

export interface Mark {
  kind: MarkKind;
  /** 看過才有的評分 1～5，0 是還沒評 */
  rating: number;
  savedAt: number;
  video: AppVideo;
}

type Marks = Record<string, Mark | undefined>;

// 片單只存在手機；用 DMM 內部番號當 key（官方番號可能是空的）
const store = createSavedStore<Marks>("joyu.marks", {}, showSaveError);

export const useMarks = store.use;
export const getMark = (no: string) => store.get()[no];

/** 直接換成指定的狀態；undefined 是移出片單（找配菜「復原」也用這個） */
export function setMark(no: string, mark: Mark | undefined) {
  store.update((current) => {
    const next = { ...current };
    if (mark) next[no] = mark;
    else delete next[no];
    return next;
  });
}

export function markAs({ images: _, ...video }: AppVideo, kind: MarkKind) {
  setMark(video.no, { kind, rating: 0, savedAt: Date.now(), video });
}

/** 想看／看過按鈕：再按一次就取消 */
export function toggleMark(video: AppVideo, kind: MarkKind) {
  if (getMark(video.no)?.kind === kind) setMark(video.no, undefined);
  else markAs(video, kind);
}

/** 按同一顆星就清掉評分 */
export function rate(no: string, rating: number) {
  const mark = getMark(no);
  if (mark)
    setMark(no, { ...mark, rating: mark.rating === rating ? 0 : rating });
}

/** 片單內容，新加入的在前 */
export const listMarks = (marks: Marks, kind: MarkKind) =>
  Object.values(marks)
    .filter((mark): mark is Mark => mark?.kind === kind)
    .sort((a, b) => b.savedAt - a.savedAt);
