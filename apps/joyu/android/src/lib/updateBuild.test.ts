// @vitest-environment jsdom
import { createElement } from "react";
import { beforeEach, expect, it, vi } from "vitest";

import { fetchJoyuAppReleases } from "@/apis/av/joyu_app.ts";
import { render } from "@app/testing/render.ts";

// 測試版（applicationId 多了 .debug）是另一個 App，裝正式版不會覆蓋它，所以不能提示更新

const installed = vi.hoisted(() => ({ id: "" }));
vi.mock("@capacitor/app", () => ({
  App: { getInfo: async () => ({ id: installed.id }) },
}));
vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => true },
  registerPlugin: () => ({}),
}));
vi.mock("@/apis/av/joyu_app.ts", () => ({ fetchJoyuAppReleases: vi.fn() }));

const release = { version: "99.0.0", notes: "- 新的", download_url: "x" };

beforeEach(() => {
  vi.resetModules();
  vi.mocked(fetchJoyuAppReleases)
    .mockReset()
    .mockResolvedValue([release] as never);
  localStorage.clear();
});

/** 打開 App、檢查完更新後，提示與設定頁看到的狀態 */
async function start(id: string) {
  installed.id = id;
  const { listenUpdate, useUpdate } = await import("@app/lib/update.ts");
  await listenUpdate();
  await new Promise((resolve) => setTimeout(resolve, 0));
  let state!: ReturnType<typeof useUpdate>;
  const view = render(
    createElement(() => {
      state = useUpdate();
      return null;
    }),
  );
  view.unmount();
  return state;
}

it("正式版照常提示更新", async () => {
  const { update, prompt, isTest } = await start("fyi.joyu.app");
  expect(update?.version).toBe("99.0.0");
  expect({ prompt, isTest }).toEqual({ prompt: true, isTest: false });
});

it("測試版不檢查也不提示，以前存下來的更新也不顯示", async () => {
  localStorage.setItem("joyu.update", JSON.stringify({ releases: [release] }));
  const { update, prompt, isTest } = await start("fyi.joyu.app.debug");
  expect(update).toBeUndefined();
  expect({ prompt, isTest }).toEqual({ prompt: false, isTest: true });
  expect(fetchJoyuAppReleases).not.toHaveBeenCalled();
});
