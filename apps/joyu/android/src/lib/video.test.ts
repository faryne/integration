import { describe, expect, it } from "vitest";

import type { Video } from "@/types/av.ts";

import { displayNo, spineTitle } from "@app/lib/video.ts";

const video = (patch: Partial<Video>) =>
  ({ no: "abc00123", title: "", actresses: [], ...patch }) as Video;

describe("spineTitle", () => {
  it("拿掉【VR】、女優名字與括號補充", () => {
    expect(
      spineTitle(
        video({
          title: "【VR】【8K】Clarity 山田花子（特典映像付き）",
          actresses: ["山田花子"],
        }),
      ),
    ).toBe("Clarity");
  });

  it("全部拿光時用原片名", () => {
    const title = "♀ 山田花子";
    expect(spineTitle(video({ title, actresses: ["山田花子"] }))).toBe(title);
  });
});

it("沒有官方番號時顯示內部番號", () => {
  expect(displayNo(video({ maker_no: " ABC-123 " }))).toBe("ABC-123");
  expect(displayNo(video({}))).toBe("ABC00123");
});
