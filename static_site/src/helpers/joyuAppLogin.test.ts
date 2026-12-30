import { expect, it } from "vitest";

import {
  buildLoginCallback,
  createLoginKey,
  isLoginCallback,
  isLoginKey,
  readLoginCallback,
} from "./joyuAppLogin.ts";

it("網站加密的內容只有產生金鑰的 App 解得開，網址裡看不到 token", async () => {
  const app = await createLoginKey();
  const url = await buildLoginCallback(app.publicKey, "google-id-token");
  expect(isLoginCallback(url)).toBe(true);
  expect(url).not.toContain("google-id-token");
  expect(await readLoginCallback(url, app.privateKey)).toBe("google-id-token");

  const other = await createLoginKey();
  await expect(readLoginCallback(url, other.privateKey)).rejects.toThrow();
});

it("內容被改過就解不開", async () => {
  const app = await createLoginKey();
  const url = await buildLoginCallback(app.publicKey, "google-id-token");
  const changed = url.replace(/data=./, (text) =>
    text.endsWith("A") ? "data=B" : "data=A",
  );
  await expect(readLoginCallback(changed, app.privateKey)).rejects.toThrow();
});

it("認得出不是 App 給的公鑰", async () => {
  expect(await isLoginKey((await createLoginKey()).publicKey)).toBe(true);
  expect(await isLoginKey("")).toBe(false);
  expect(await isLoginKey("abc")).toBe(false);
});
