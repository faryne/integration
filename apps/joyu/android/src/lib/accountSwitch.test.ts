import axios, { type AxiosRequestConfig } from "axios";
import { beforeEach, expect, it, vi } from "vitest";

import { joyuApi } from "@/apis/av/joyu_me.ts";

import {
  clearSignals,
  flushSignals,
  recordSignal,
  undoSkip,
} from "@app/lib/signals.ts";

// 切換帳號時，前一個帳號還沒送完的動作不能用新帳號的身分送出

const auth = vi.hoisted(() => ({
  currentUser: null as {
    uid: string;
    getIdToken: () => Promise<string>;
  } | null,
}));
vi.mock("@/lib/joyuFirebase.ts", () => ({
  joyuFirebaseReady: true,
  getJoyuAuth: () => ({ auth }),
}));
vi.mock("@app/lib/account.ts", () => ({
  getAccount: () => auth.currentUser && { uid: auth.currentUser.uid },
}));

const signIn = (uid: string) => {
  auth.currentUser = { uid, getIdToken: async () => uid };
};

interface Request {
  /** 用誰的身分 */
  as: string;
  call: string;
  body: string;
  succeed: () => void;
  fail: (status?: number) => void;
}
let requests: Request[];
/** 等第 n 個請求送出 */
const request = (n: number) =>
  vi.waitFor(() => {
    expect(requests.length).toBeGreaterThanOrEqual(n);
    return requests[n - 1];
  });
/** 讓已經排好的都跑完 */
const idle = () => new Promise((resolve) => setTimeout(resolve, 20));

let n = 0;
beforeEach(() => {
  requests = [];
  // 每個測試用不同帳號，免得接到前一個測試的佇列
  n += 1;
  signIn(`A${n}`);
  vi.spyOn(axios, "request").mockImplementation(
    (config: AxiosRequestConfig) =>
      new Promise((resolve, reject) => {
        requests.push({
          as: String(config.headers?.Authorization).replace("Bearer ", ""),
          call: `${config.method} ${config.url?.split("/me")[1]}`,
          body: JSON.stringify(config.data ?? null),
          succeed: () => resolve({ data: { data: null } } as never),
          fail: (status) =>
            reject(
              Object.assign(new Error("failed"), {
                isAxiosError: true,
                response: status && { status },
              }),
            ),
        });
      }),
  );
});

const byB = () => requests.filter(({ as }) => as === `B${n}`);

it("送到一半換帳號：送失敗的那批不會用新帳號重送", async () => {
  recordSignal("from-a", "skip");
  void flushSignals();
  const sending = await request(1);
  signIn(`B${n}`);
  recordSignal("from-b", "open");
  sending.fail();
  await idle();
  void flushSignals();
  await idle();
  expect(byB()).toHaveLength(1);
  expect(byB()[0].body).toContain("from-b");
  expect(byB()[0].body).not.toContain("from-a");
});

it("送到一半換帳號：401 重試仍用原本的帳號", async () => {
  recordSignal("from-a", "skip");
  void flushSignals();
  const sending = await request(1);
  signIn(`B${n}`);
  sending.fail(401);
  await idle();
  expect(byB()).toEqual([]);
});

it("排隊中的復原與清除，換帳號後不會動到新帳號", async () => {
  recordSignal("from-a", "skip");
  void flushSignals();
  const sending = await request(1);
  undoSkip("from-a");
  const cleared = clearSignals();
  const result = expect(cleared).rejects.toThrow();
  signIn(`B${n}`);
  sending.succeed();
  await idle();
  expect(byB()).toEqual([]);
  await result;
});

it("前一個帳號的請求卡住時，新帳號照常送出", async () => {
  recordSignal("from-a", "skip");
  void flushSignals();
  await request(1);
  signIn(`B${n}`);
  recordSignal("from-b", "skip");
  void flushSignals();
  await idle();
  expect(byB()).toHaveLength(1);
});

it("片單等 API 指定了帳號，換人之後就不送", async () => {
  signIn(`B${n}`);
  await expect(
    joyuApi("DELETE", "/marks/x", { uid: `A${n}` }),
  ).rejects.toThrow();
  expect(requests).toEqual([]);
});
