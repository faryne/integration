import {
  MutationObserver,
  onlineManager,
  QueryObserver,
} from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";

import { listsKey, marksKey } from "@/apis/av/joyu_marks.ts";
import { feedKey, followsKey } from "@/apis/av/joyu_me.ts";

import { queryClient } from "@app/lib/queryClient.ts";
import { refreshFollows, refreshMarks } from "@app/lib/refresh.ts";

vi.mock("@/lib/joyuFirebase.ts", () => ({ getJoyuAuth: () => undefined }));

// 伺服器上的資料；另一台裝置改的就直接改這裡
let server = "舊";
const load = (queryKey: readonly unknown[]) =>
  queryClient.fetchQuery({ queryKey, queryFn: async () => server });
const cached = (queryKey: readonly unknown[]) =>
  queryClient.getQueryData(queryKey);
/** 等已經排好的都跑完 */
const idle = () => new Promise((resolve) => setTimeout(resolve, 20));

const stops: (() => void)[] = [];
const watch = (queryKey: readonly unknown[]) =>
  stops.push(
    new QueryObserver(queryClient, {
      queryKey,
      queryFn: async () => server,
      staleTime: Infinity,
    }).subscribe(() => undefined),
  );

/** 送出一個還沒回來的修改 */
function save(uid: string) {
  let finish!: () => void;
  const sent = new Promise<void>((resolve) => (finish = resolve));
  void new MutationObserver(queryClient, {
    mutationFn: (_: { uid: string }) => sent,
  }).mutate({ uid });
  return finish;
}

afterEach(() => {
  stops.splice(0).forEach((stop) => stop());
  queryClient.clear();
  onlineManager.setOnline(true);
  server = "舊";
});

it("片單下拉：書籤狀態沒有畫面在用也會換新，別的帳號不動", async () => {
  const shelves = [...listsKey("a"), "shelves"];
  const ofVideo = [...listsKey("a"), "of", "x1"];
  watch(shelves);
  for (const key of [marksKey("a"), marksKey("b"), shelves, ofVideo])
    await load(key);
  server = "新";
  await refreshMarks("a");
  expect(cached(marksKey("a"))).toBe("新");
  expect(cached(shelves)).toBe("新");
  // 沒在畫面上的丟掉，下次打開那部影片會重抓
  expect(cached(ofVideo)).toBeUndefined();
  expect(cached(marksKey("b"))).toBe("舊");
});

it("追蹤下拉：愛心狀態一起換新", async () => {
  watch(feedKey("a"));
  for (const key of [followsKey("a"), feedKey("a")]) await load(key);
  server = "新";
  await refreshFollows("a");
  expect(cached(followsKey("a"))).toBe("新");
  expect(cached(feedKey("a"))).toBe("新");
});

it("還有修改沒送完時等它做完才重抓，不會蓋掉剛按的", async () => {
  await load(marksKey("a"));
  const finish = save("a");
  queryClient.setQueryData(marksKey("a"), "剛按的");
  const refreshed = refreshMarks("a");
  await idle();
  expect(cached(marksKey("a"))).toBe("剛按的");
  server = "存好了";
  finish();
  await refreshed;
  expect(cached(marksKey("a"))).toBe("存好了");
});

it("斷線時不會一直等停住的修改", async () => {
  await load(marksKey("a"));
  onlineManager.setOnline(false);
  save("a");
  await refreshMarks("a");
  expect(cached(marksKey("a"))).toBe("舊");
});
