import { DatabaseSync } from "node:sqlite";

import { beforeEach, expect, test } from "vitest";

import type { NekomaidArtwork } from "@/types/nekomaid.ts";
import {
  BackupError,
  exportLibrary,
  importLibrary,
  parseBackup,
} from "@app/lib/library/backup.ts";
import {
  collectionIdsOf,
  createCollection,
  listCollections,
  removeCollection,
  setInCollection,
} from "@app/lib/library/collections.ts";
import { Database } from "@app/lib/library/database.ts";
import {
  addFavorite,
  artworkIdOf,
  favoriteKeys,
  isFavorite,
  listFavorites,
  newFavorite,
  refreshFavorite,
  removeFavorite,
} from "@app/lib/library/favorites.ts";
import { listRetrieves, upsertRetrieve } from "@app/lib/library/retrieves.ts";

/** 跟原生外掛一樣：查詢參數都以文字綁定，寫入包在交易裡 */
function openMemoryDatabase() {
  const sqlite = new DatabaseSync(":memory:");
  return new Database({
    query: async ({ sql, args }) => ({
      rows: sqlite
        .prepare(sql)
        .all(...args.map(String))
        .map((row) => ({ ...row })),
    }),
    batch: async ({ statements }) => {
      sqlite.exec("BEGIN");
      try {
        for (const { sql, args } of statements)
          sqlite.prepare(sql).run(...args);
        sqlite.exec("COMMIT");
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
  });
}

const artwork = (id: string, extra: Partial<NekomaidArtwork> = {}) =>
  ({
    artwork_id: id,
    author_id: 9,
    from: "pixiv",
    title: `作品${id}`,
    tags: [],
    thumb: `http://cdn/${id}.jpg`,
    photos: [{ url: "https://cdn/x", width: 700, height: 1000 }],
    ...extra,
  }) as NekomaidArtwork;
const idOf = (id: string) => artworkIdOf(artwork(id));
const add = (db: Database, id: string, at: number, extra = {}) =>
  addFavorite(db, newFavorite(artwork(id, extra), "畫師", at));
const list = (db: Database, options = {}) =>
  listFavorites(db, { showR18: true, limit: 60, offset: 0, ...options });
const ids = async (db: Database, options = {}) =>
  (await list(db, options)).items.map((item) => item.artworkId);

let db: Database;
beforeEach(() => {
  db = openMemoryDatabase();
});

test("收藏依時間新到舊分頁，沒開 R18 時不列出但告訴有幾件", async () => {
  await add(db, "1", 1);
  await add(db, "2", 2, { is_r18: true });
  await add(db, "3", 3);
  expect(await ids(db)).toEqual(["3", "2", "1"]);
  expect(await ids(db, { limit: 1, offset: 1 })).toEqual(["2"]);
  expect(await list(db, { showR18: false })).toMatchObject({
    items: [{ artworkId: "3" }, { artworkId: "1" }],
    total: 2,
    hidden: 1,
  });
  expect((await list(db)).items[0]).toMatchObject({
    thumb: "https://cdn/3.jpg",
    authorId: "9",
    isR18: false,
    pageCount: 1,
  });
});

test("取消收藏時也從收藏集拿掉，重新收藏不會自動回到收藏集", async () => {
  await add(db, "1", 1);
  const cats = await createCollection(db, " 貓 ");
  await setInCollection(db, cats, idOf("1"), true);
  expect(await listCollections(db, true)).toEqual([
    { id: cats, name: "貓", count: 1, cover: "https://cdn/1.jpg" },
  ]);
  await removeFavorite(db, idOf("1"));
  expect(await isFavorite(db, idOf("1"))).toBe(false);
  await add(db, "1", 2);
  expect(await isFavorite(db, idOf("1"))).toBe(true);
  expect(await collectionIdsOf(db, idOf("1"))).toEqual([]);
});

test("打開作品時換成新的縮圖、補上畫師名稱，其他資料不變", async () => {
  await addFavorite(db, newFavorite(artwork("1"), "", 1));
  await add(db, "2", 2);
  const opened = (id: string, extra = {}) =>
    refreshFavorite(db, newFavorite(artwork(id, extra), "新名稱", 9));
  const thumb_480 = "https://cdn/480.jpg";
  expect(await opened("1", { thumb_480 })).toBe(true);
  expect(await opened("1", { thumb_480 })).toBe(false);
  // 有畫師名稱、縮圖一樣，或這次沒有縮圖時不動
  expect(await opened("2")).toBe(false);
  expect(await opened("2", { thumb: undefined })).toBe(false);
  expect(await opened("3")).toBe(false);
  expect((await list(db)).items).toMatchObject([
    { artworkId: "2", authorName: "畫師", thumb: "https://cdn/2.jpg" },
    { artworkId: "1", authorName: "新名稱", thumb: thumb_480, addedAt: 1 },
  ]);
  expect(await favoriteKeys(db)).toEqual(new Set(["pixiv/9/1", "pixiv/9/2"]));
});

test("作品可以放進多個收藏集；刪除收藏集時作品仍是收藏", async () => {
  await add(db, "1", 1);
  const cats = await createCollection(db, "貓", 1);
  const walls = await createCollection(db, "桌布", 2);
  await setInCollection(db, cats, idOf("1"), true);
  await setInCollection(db, walls, idOf("1"), true);
  expect((await collectionIdsOf(db, idOf("1"))).sort()).toEqual(
    [cats, walls].sort(),
  );
  await setInCollection(db, cats, idOf("1"), false);
  expect(await ids(db, { collectionId: cats })).toEqual([]);
  expect(await ids(db, { collectionId: walls })).toEqual(["1"]);
  await removeCollection(db, walls);
  expect((await listCollections(db, true)).map(({ name }) => name)).toEqual([
    "貓",
  ]);
  expect(await ids(db)).toEqual(["1"]);
});

test("沒開 R18 時，收藏集的件數與封面不含 R18", async () => {
  await add(db, "1", 1, { is_r18: true });
  const id = await createCollection(db, "貓");
  await setInCollection(db, id, idOf("1"), true);
  expect(await listCollections(db, false)).toMatchObject([
    { count: 0, cover: null },
  ]);
});

const done = {
  site: "pixiv",
  artworkId: "5",
  status: "done",
  createdAt: 5,
  path: "/pixiv/9/5",
  title: "五",
  isR18: false,
} as const;

test("匯出後匯入新手機，資料一樣", async () => {
  await add(db, "1", 1, { is_animated: 1 });
  await add(db, "2", 2);
  const id = await createCollection(db, "貓", 3);
  await setInCollection(db, id, idOf("1"), true, 4);
  await db.batch([upsertRetrieve(done)]);
  await add(db, "3", 3);
  await removeFavorite(db, idOf("3"));

  const phone = openMemoryDatabase();
  const text = await exportLibrary(db, 10);
  expect(await importLibrary(phone, parseBackup(text))).toEqual({
    favorites: 2,
    retrieves: 1,
  });
  expect(await exportLibrary(phone, 10)).toBe(text);
  // 同一個檔案再匯入一次，不會多出東西
  expect(await importLibrary(phone, parseBackup(text))).toEqual({
    favorites: 0,
    retrieves: 0,
  });
  expect(await exportLibrary(phone, 10)).toBe(text);
});

test("第 1 版的檔案（作品列在收藏集裡）仍然可以匯入", async () => {
  const backup = parseBackup(
    JSON.stringify({
      format: "nekomaid-library",
      version: 1,
      exportedAt: 9,
      favorites: [
        { ...idOf("1"), title: "一", addedAt: 1 },
        { ...idOf("2"), title: "二", addedAt: 2 },
      ],
      collections: [
        {
          id: "a",
          name: "貓",
          createdAt: 3,
          items: [
            { ...idOf("1"), addedAt: 4 },
            { ...idOf("9"), addedAt: 5 },
          ],
        },
        { id: "b", name: "空的", createdAt: 2, items: [] },
      ],
    }),
  );
  await importLibrary(db, backup);
  expect(await ids(db)).toEqual(["2", "1"]);
  expect(await ids(db, { collectionId: "a" })).toEqual(["1"]);
  expect(await listCollections(db, true)).toMatchObject([
    { id: "a", count: 1 },
    { id: "b", count: 0 },
  ]);
  const exported = JSON.parse(await exportLibrary(db));
  expect(exported.version).toBe(2);
  expect(exported.favorites[1].collections).toEqual([{ id: "a", addedAt: 4 }]);
  expect(exported.collections[0]).toEqual({
    id: "a",
    name: "貓",
    createdAt: 3,
  });
});

test("匯入時跟現有的合併：同名收藏集合在一起，刪過的恢復，不刪原有的", async () => {
  await add(db, "1", 1);
  const old = await createCollection(db, "貓", 1);
  await setInCollection(db, old, idOf("1"), true, 1);
  await db.batch([upsertRetrieve(done)]);
  const backup = parseBackup(await exportLibrary(db));

  const phone = openMemoryDatabase();
  await add(phone, "1", 1);
  await removeFavorite(phone, idOf("1"));
  await add(phone, "2", 2);
  const mine = await createCollection(phone, "貓", 9);
  await setInCollection(phone, mine, idOf("2"), true, 9);
  await phone.batch([
    upsertRetrieve({ ...done, status: "exists", createdAt: 8 }),
  ]);
  await importLibrary(phone, backup);
  expect(await ids(phone)).toEqual(["2", "1"]);
  expect(await listCollections(phone, true)).toMatchObject([
    { id: mine, name: "貓", count: 2 },
  ]);
  expect(await listRetrieves(phone)).toMatchObject([{ status: "exists" }]);
});

test("不是匯出的檔案、較新的版本都不能匯入；壞掉的欄位略過", () => {
  const file = (extra: object) =>
    JSON.stringify({ format: "nekomaid-library", version: 1, ...extra });
  expect(() => parseBackup("{")).toThrow(BackupError);
  expect(() => parseBackup("null")).toThrow(BackupError);
  expect(() => parseBackup('{"favorites":[]}')).toThrow(BackupError);
  expect(() => parseBackup(file({ version: 3 }))).toThrow("較新的版本");
  const id = idOf("1");
  const backup = parseBackup(
    file({
      version: 2,
      favorites: [
        null,
        { site: "pixiv" },
        {
          ...id,
          thumb: "javascript:x",
          collections: [{ id: "a" }, { id: "b" }],
        },
      ],
      collections: [{ id: "a", name: "貓" }, { id: "b" }],
      retrieves: [
        { ...done, status: "sending" },
        { ...done, path: "//evil.test/a/b" },
      ],
    }),
  );
  expect(backup.favorites).toMatchObject([{ artworkId: "1", thumb: null }]);
  expect(backup.favorites[0].collections).toEqual([{ id: "a", addedAt: 0 }]);
  expect(backup.collections).toHaveLength(1);
  expect(backup.retrieves).toHaveLength(1);
  expect(backup.retrieves[0].path).toBeUndefined();
});
