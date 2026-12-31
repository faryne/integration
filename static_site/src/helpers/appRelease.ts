/** 更新內容拆成一項一項；內容來自各個 App 的 RELEASE_NOTES.md */
export function releaseNoteItems(notes: string) {
  return notes
    .split("\n")
    .map((line) => line.replace(/^\s*[-*]\s+/, "").trim())
    .filter(Boolean);
}

/** 版本都是 major.minor.patch（後端只回傳這種格式） */
export function isNewerVersion(version: string, current: string) {
  const [a, b] = [version, current].map((v) => v.split(".").map(Number));
  const index = a.findIndex((part, i) => part !== b[i]);
  return index >= 0 && a[index] > b[index];
}
