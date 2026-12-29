/** 更新內容拆成一項一項；內容來自 apps/nekomaid/android/RELEASE_NOTES.md */
export function releaseNoteItems(notes: string) {
  return notes
    .split("\n")
    .map((line) => line.replace(/^\s*[-*]\s+/, "").trim())
    .filter(Boolean);
}
