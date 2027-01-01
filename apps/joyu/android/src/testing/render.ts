import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";

// 測試用的最小畫面工具；用到的測試檔開頭要加 @vitest-environment jsdom

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/** 畫進一個空白容器；rerender 換內容，unmount 收掉 */
export function render(node: ReactNode) {
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  const rerender = (next: ReactNode) => act(() => root.render(next));
  rerender(node);
  return {
    container,
    rerender,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

/** 像使用者那樣把輸入框的內容改成 text */
export function type(input: HTMLInputElement, text: string) {
  // React 攔了 value 的 setter，要用原生的才會觸發 onChange
  const { set } = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )!;
  act(() => {
    set!.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
