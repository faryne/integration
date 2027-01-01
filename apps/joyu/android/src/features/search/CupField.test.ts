// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { afterEach, expect, it } from "vitest";

import { CupField } from "@app/features/search/CupField.tsx";
import { render, type } from "@app/testing/render.ts";

let cups: string[] | undefined;
let view: ReturnType<typeof render>;

function open(initial?: string[]) {
  function Host() {
    const [value, setValue] = useState(initial);
    cups = value;
    return createElement(CupField, { cups: value, onChange: setValue });
  }
  view = render(createElement(Host));
  const input = view.container.querySelector("input")!;
  act(() => input.focus());
  return input;
}
/** 一個字一個字接在現在的內容後面 */
const press = (input: HTMLInputElement, keys: string) => {
  for (const key of keys) type(input, input.value + key);
};
afterEach(() => view.unmount());

it("逐字打得出 AA、AAA，打完留在輸入框", () => {
  const input = open();
  press(input, "aa");
  expect(cups).toEqual(["AA"]);
  press(input, "a");
  expect(cups).toEqual(["AAA"]);
  act(() => input.blur());
  expect(input.value).toBe("AAA");
});

it("跟已經選的一起留著；退格後不留下打到一半的", () => {
  const input = open(["A", "D"]);
  press(input, "aa、k");
  expect(cups).toEqual(["A", "D", "AA", "K"]);
  type(input, "aa");
  type(input, "");
  expect(cups).toEqual(["A", "D"]);
});

it("整段貼上也可以", () => {
  type(open(), "AA, M");
  expect(cups).toEqual(["AA", "M"]);
});

it("打的是已經有的選項，打完改成選項亮起來", () => {
  const input = open();
  press(input, "d");
  expect(input.value).toBe("d");
  act(() => input.blur());
  expect(input.value).toBe("");
  expect(cups).toEqual(["D"]);
});
