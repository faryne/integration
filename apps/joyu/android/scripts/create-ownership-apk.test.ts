import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeEach, expect, it } from "vitest";

// 用假的 gh、zip、apksigner 測檢查的順序，不會碰到真的金鑰；APK 的內容就是它的憑證指紋，"broken" 代表驗章失敗

const root = mkdtempSync(path.join(tmpdir(), "joyu-ownership-"));
const at = (...names: string[]) => path.join(root, ...names);
const output = at("joyu-ownership.apk");
const signed = at("signed.log");

const stub = (name: string, body: string) =>
  writeFileSync(at("bin", name), `#!/usr/bin/env bash\n${body}\n`, {
    mode: 0o755,
  });

mkdirSync(at("bin"));
mkdirSync(at("keys"));
copyFileSync(
  path.join(import.meta.dirname, "create-ownership-apk.sh"),
  at("create-ownership-apk.sh"),
);
writeFileSync(at("signing-cert.sha256"), "published\n");
writeFileSync(at("keys", "password.txt"), "test-password\n");
stub(
  "gh",
  `if [ "$2" = list ]; then echo joyu-android-v1.0.1; exit; fi
while [ "$1" != --output ]; do shift; done
printf '%s' "$RELEASED" > "$2"`,
);
stub("zip", `cp "$3" "${at("snippet.log")}"`);
stub(
  "apksigner",
  `if [ "$1" = verify ]; then
  cert="$(cat "$3")"
  [ "$cert" != broken ] || exit 1
  echo "Signer #1 certificate SHA-256 digest: $cert"
  exit
fi
echo sign >> "${signed}"
while [ "$1" != --out ]; do [ "$1" != --ks ] || ks="$2"; shift; done
cp "$ks" "$2"`,
);

const run = ({ released = "published", key = "published", input = "code" }) => {
  writeFileSync(at("keys", "release.keystore"), key);
  return spawnSync("bash", [at("create-ownership-apk.sh")], {
    cwd: root,
    encoding: "utf8",
    input,
    env: {
      ...process.env,
      RELEASED: released,
      JOYU_SIGNING_DIR: at("keys"),
      PATH: `${at("bin")}:${process.env.PATH}`,
    },
  });
};

beforeEach(() => {
  for (const file of [output, signed]) rmSync(file, { force: true });
});
afterAll(() => rmSync(root, { recursive: true }));

it("把代碼放進正式版 APK 後重新簽章", () => {
  const result = run({ input: "code\n" });
  expect(result.status, result.stderr).toBe(0);
  expect(readFileSync(at("snippet.log"), "utf8")).toBe("code");
  expect(existsSync(output)).toBe(true);
});

it.each([
  ["別的金鑰簽的", { released: "other" }, "不是用已發佈的金鑰簽的"],
  ["損毀的", { released: "broken" }, "簽章無效"],
  ["沒有代碼", { input: "" }, "沒有收到代碼"],
])("%s就停，不使用正式金鑰", (_, options, message) => {
  const result = run(options);
  expect(result.status).toBe(1);
  expect(result.stderr).toContain(message);
  expect(existsSync(signed)).toBe(false);
  expect(existsSync(output)).toBe(false);
});

it("電腦上的金鑰不是同一把就不留下 APK", () => {
  const result = run({ key: "other" });
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("不是同一把金鑰");
  expect(existsSync(output)).toBe(false);
});
