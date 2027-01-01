import { execFileSync, spawnSync } from "node:child_process";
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
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";

// 用臨時產生的金鑰與假的 gh 測，不會碰到真的金鑰與 secrets

const root = mkdtempSync(path.join(tmpdir(), "joyu-signing-"));
const at = (...names: string[]) => path.join(root, ...names);
const secrets = at("secrets.log");

function createKey(dir: string) {
  mkdirSync(at(dir));
  writeFileSync(at(dir, "password.txt"), "test-password\n");
  const store = ["-keystore", at(dir, "release.keystore")];
  const common = ["-storepass", "test-password", "-alias", "release"];
  execFileSync(
    "keytool",
    [
      "-genkeypair",
      ...store,
      ...common,
      ...["-storetype", "PKCS12", "-keyalg", "RSA", "-dname", "CN=test"],
    ],
    { stdio: "ignore" },
  );
  const cert = execFileSync("keytool", ["-exportcert", ...store, ...common], {
    stdio: ["ignore", "pipe", "ignore"],
  });
  return execFileSync("openssl", ["dgst", "-sha256", "-r"], { input: cert })
    .toString()
    .split(" ")[0];
}

const run = (dir: string) =>
  spawnSync("bash", [at("sync-signing-key.sh")], {
    encoding: "utf8",
    env: {
      ...process.env,
      JOYU_SIGNING_DIR: at(dir),
      PATH: `${at("bin")}:${process.env.PATH}`,
    },
  });

beforeAll(() => {
  copyFileSync(
    path.join(import.meta.dirname, "sync-signing-key.sh"),
    at("sync-signing-key.sh"),
  );
  writeFileSync(at("signing-cert.sha256"), `${createKey("published")}\n`);
  createKey("other");
  mkdirSync(at("bin"));
  // 假的 gh：只記下設了哪些 secret
  writeFileSync(
    at("bin", "gh"),
    `#!/usr/bin/env bash\n[ "$1" = secret ] || exit 0\ncat > /dev/null\necho "$3" >> "${secrets}"\n`,
    { mode: 0o755 },
  );
}, 60_000);
beforeEach(() => rmSync(secrets, { force: true }));
afterAll(() => rmSync(root, { recursive: true }));

it("跟已發佈的是同一把才更新 secrets", () => {
  const result = run("published");
  expect(result.status, result.stderr).toBe(0);
  expect(readFileSync(secrets, "utf8")).toBe(
    "JOYU_KEYSTORE_BASE64\nJOYU_KEYSTORE_PASSWORD\n",
  );
});

it("找不到金鑰就停，不產生新的", () => {
  const result = run("missing");
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("找不到");
  expect(existsSync(at("missing"))).toBe(false);
  expect(existsSync(secrets)).toBe(false);
});

it("不是同一把就停", () => {
  const result = run("other");
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("跟已發佈的 App 不同");
  expect(existsSync(secrets)).toBe(false);
});

it("密碼不對就停", () => {
  writeFileSync(at("other", "password.txt"), "wrong-password\n");
  const result = run("other");
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("讀不出金鑰");
  expect(existsSync(secrets)).toBe(false);
});
