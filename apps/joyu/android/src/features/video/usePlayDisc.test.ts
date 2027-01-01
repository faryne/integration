// @vitest-environment jsdom
import { act, createElement } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { usePlayDisc } from "@app/features/video/usePlayDisc.ts";
import { render } from "@app/testing/render.ts";

const onPlay = vi.fn();
let disc: ReturnType<typeof usePlayDisc>;
let view: ReturnType<typeof render>;

function Host({ active }: { active: boolean }) {
  disc = usePlayDisc({
    active,
    box: { current: null },
    full: false,
    setFull: () => undefined,
    onPlay,
  });
  return null;
}
const show = (active: boolean) =>
  view.rerender(createElement(Host, { active }));
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
  onPlay.mockClear();
  view = render(createElement(Host, { active: true }));
});
afterEach(() => {
  view.unmount();
  vi.useRealTimers();
});

it("等動畫演完只播放一次", () => {
  act(() => disc.play());
  act(() => disc.play());
  wait(700);
  expect(onPlay).not.toHaveBeenCalled();
  wait(5000);
  expect(onPlay).toHaveBeenCalledTimes(1);
});

it.each([100, 700])(
  "播放 %i ms 後打開別的或關掉抽屜就取消，回來也不會接著播",
  (ms) => {
    act(() => disc.play());
    wait(ms);
    show(false);
    expect(disc.step).toBe("idle");
    wait(5000);
    show(true);
    wait(5000);
    expect(onPlay).not.toHaveBeenCalled();
    act(() => disc.play());
    wait(700);
    wait(5000);
    expect(onPlay).toHaveBeenCalledTimes(1);
  },
);
