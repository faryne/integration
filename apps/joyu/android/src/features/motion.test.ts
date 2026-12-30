import { expect, it } from "vitest";

import type { AppVideo } from "@app/lib/video.ts";

import { rackOffset, spineWidth } from "./shelf/spine.ts";
import { faceAt, nearestAngle, snapAngle } from "./video/boxAngle.ts";

it("書背厚度有上下限", () => {
  const width = (duration?: number) => spineWidth({ duration } as AppVideo);
  expect(width(undefined)).toBe(22);
  expect(width(120)).toBe(26);
  expect(width(1442)).toBe(42);
});

it("片架兩端不留白，中間的片置中", () => {
  const widths = Array(30).fill(22);
  expect(rackOffset(widths, 0, 374)).toBe(0);
  expect(rackOffset(widths, 15, 374)).toBe(187 - (15 * 24 + 81));
  expect(rackOffset(widths, 29, 374)).toBe(374 - (30 * 24 + 138));
  expect(rackOffset([22, 22], 1, 374)).toBe(0);
});

it("外盒停在最近的一面，轉過頭也不會倒轉回來", () => {
  expect(snapAngle(50)).toBe(28);
  expect(snapAngle(70)).toBe(90);
  expect(snapAngle(340)).toBe(388);
  expect(snapAngle(-100)).toBe(-168);
  expect(nearestAngle(388, [90])).toBe(450);
  expect(faceAt(-168).label).toBe("封底");
});
