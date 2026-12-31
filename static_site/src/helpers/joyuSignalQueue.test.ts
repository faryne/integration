import { expect, it, vi } from "vitest";

import type { JoyuVideoSignal } from "@/apis/av/joyu_signals.ts";

import { createSignalQueue, FLUSH_SIZE } from "./joyuSignalQueue.ts";

function setup(
  send = vi.fn<(signals: JoyuVideoSignal[]) => Promise<void>>(async () => {}),
) {
  const removeSkip = vi.fn<(no: string) => Promise<void>>(async () => {});
  const clear = vi.fn(async () => {});
  const queue = createSignalQueue({
    send,
    removeSkip,
    clear,
    isRejected: (e) => e === "rejected",
    batchLimit: 50,
  });
  return { queue, send, removeSkip, clear };
}

it("滿一批才送，沒滿的等 flush", async () => {
  const { queue, send } = setup();
  for (let i = 0; i < FLUSH_SIZE + 5; i++) queue.record(`v${i}`, "skip");
  await queue.flush();
  expect(send.mock.calls.flatMap(([batch]) => batch)).toHaveLength(15);
  expect(send.mock.calls.length).toBeLessThanOrEqual(3);
  await queue.flush();
  expect(send.mock.calls.flatMap(([batch]) => batch)).toHaveLength(15);
});

it("送失敗的留到下一批，內容被拒絕的丟掉", async () => {
  const send = vi.fn<(signals: JoyuVideoSignal[]) => Promise<void>>(
    async () => {},
  );
  const { queue } = setup(send);
  send.mockRejectedValueOnce("offline");
  queue.record("a", "open");
  await queue.flush();
  queue.record("b", "play");
  await queue.flush();
  expect(send.mock.lastCall?.[0].map(({ no }) => no)).toEqual(["a", "b"]);

  send.mockRejectedValueOnce("rejected");
  queue.record("bad", "open");
  await queue.flush();
  send.mockClear();
  await queue.flush();
  expect(send).not.toHaveBeenCalled();
});

it("還沒送出的跳過直接拿掉，點開的紀錄留著", async () => {
  const { queue, send, removeSkip } = setup();
  queue.record("a", "open");
  queue.record("a", "skip");
  await queue.undoSkip("a");
  await queue.flush();
  expect(removeSkip).not.toHaveBeenCalled();
  expect(send).toHaveBeenCalledWith([{ no: "a", action: "open" }]);
});

it("正在送的跳過，等送完才請後端刪", async () => {
  const order: string[] = [];
  let finish = () => {};
  const send = vi.fn<(signals: JoyuVideoSignal[]) => Promise<void>>(
    async () => {
      await new Promise<void>((resolve) => (finish = resolve));
      order.push("sent");
    },
  );
  const { queue, removeSkip } = setup(send);
  removeSkip.mockImplementation(async () => void order.push("removed"));
  queue.record("a", "skip");
  const flushed = queue.flush();
  await vi.waitFor(() => expect(send).toHaveBeenCalled());
  const undone = queue.undoSkip("a");
  finish();
  await Promise.all([flushed, undone]);
  expect(order).toEqual(["sent", "removed"]);
});

it("清除會丟掉還沒送的；失敗時要讓畫面知道", async () => {
  const { queue, send, clear } = setup();
  queue.record("a", "skip");
  await queue.clear();
  await queue.flush();
  expect(send).not.toHaveBeenCalled();
  clear.mockRejectedValueOnce(new Error("offline"));
  await expect(queue.clear()).rejects.toThrow("offline");
});
