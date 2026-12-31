import { expect, it } from "vitest";

import type { AppRelease } from "@/types/appRelease.ts";

import { findUpdate } from "@app/lib/update.ts";

const release = (version: string) =>
  ({
    version,
    notes: `- ${version} 的更新`,
    download_url: `https://example.com/${version}.apk`,
  }) as AppRelease;

const releases = ["1.10.0", "1.9.0", "1.0.0"].map(release);

it("跳過好幾版時更新到最新版，並列出中間每一版的內容", () => {
  expect(findUpdate(releases, "1.0.0")).toEqual({
    version: "1.10.0",
    downloadUrl: "https://example.com/1.10.0.apk",
    notes: ["1.10.0 的更新", "1.9.0 的更新"],
  });
});

it("已經是最新、或還沒發佈過，就沒有更新", () => {
  expect(findUpdate(releases, "1.10.0")).toBeUndefined();
  expect(findUpdate(releases, "2.0.0")).toBeUndefined();
  expect(findUpdate([], "1.0.0")).toBeUndefined();
});
