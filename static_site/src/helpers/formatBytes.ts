// 把位元組數轉成人看得懂的大小（B／KB／MB／GB），整數不帶多餘的 .0。
// 全站共用，不要在各頁面各寫一份。
export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${Number((bytes / 1024).toFixed(1))} KB`;
  if (bytes < 1024 ** 3) return `${Number((bytes / 1024 ** 2).toFixed(1))} MB`;
  return `${Number((bytes / 1024 ** 3).toFixed(2))} GB`;
}
