import {
  type ArtworkId,
  type Favorite,
  favoriteColumns,
  type FavoriteRow,
  toFavorite,
  upsertFavorite,
} from "@app/lib/library/favorites.ts";
import {
  upsertCollection,
  upsertCollectionItem,
} from "@app/lib/library/collections.ts";
import type { Database, Statement } from "@app/lib/library/database.ts";
import { listRetrieves, upsertRetrieve } from "@app/lib/library/retrieves.ts";
import {
  restoreRecords,
  type RetrieveRecord,
} from "@app/lib/retrieveHistory.ts";

const format = "nekomaid-library";
// 第 1 版（App 0.3.0、0.3.1）把作品列在收藏集的 items 裡，仍然可以匯入
const version = 2;

interface BackupCollection {
  id: string;
  name: string;
  createdAt: number;
}

/** 作品在哪個收藏集、什麼時候放進去的 */
interface Membership {
  id: string;
  addedAt: number;
}

type BackupFavorite = Favorite & { collections: Membership[] };

/** 匯出的檔案內容；只有目前看得到的資料，不含刪除過的 */
export interface Backup {
  exportedAt: number;
  favorites: BackupFavorite[];
  collections: BackupCollection[];
  retrieves: RetrieveRecord[];
}

const idKey = ({ site, authorId, artworkId }: ArtworkId) =>
  `${site}/${authorId}/${artworkId}`;
const retrieveKey = ({ site, artworkId }: RetrieveRecord) =>
  `${site}/${artworkId}`;

/** 每件作品所在的收藏集 */
function groupMemberships(items: (ArtworkId & Membership)[]) {
  const groups = new Map<string, Membership[]>();
  for (const item of items) {
    const group = groups.get(idKey(item)) ?? [];
    group.push({ id: item.id, addedAt: item.addedAt });
    groups.set(idKey(item), group);
  }
  return groups;
}

async function readLibrary(db: Database) {
  const [favorites, collections, items, retrieves] = await Promise.all([
    db.query<FavoriteRow>(
      `SELECT ${favoriteColumns} FROM favorites f WHERE f.deleted_at IS NULL ORDER BY f.added_at DESC`,
    ),
    db.query<BackupCollection>(
      `SELECT id, name, created_at AS createdAt FROM collections WHERE deleted_at IS NULL ORDER BY created_at DESC`,
    ),
    db.query<ArtworkId & Membership>(
      `SELECT collection_id AS id, site, author_id AS authorId, artwork_id AS artworkId, added_at AS addedAt
       FROM collection_items WHERE deleted_at IS NULL ORDER BY added_at, collection_id`,
    ),
    listRetrieves(db),
  ]);
  const memberships = groupMemberships(items);
  return {
    favorites: favorites.map((row) => ({
      ...toFavorite(row),
      collections: memberships.get(idKey(row)) ?? [],
    })),
    collections,
    retrieves,
  };
}

export async function exportLibrary(db: Database, now = Date.now()) {
  const library = await readLibrary(db);
  return JSON.stringify({
    format,
    version,
    exportedAt: now,
    ...library,
    retrieves: restoreRecords(library.retrieves),
  });
}

/** 檔案不能用；message 直接顯示給使用者 */
export class BackupError extends Error {}

type Json = Record<string, unknown>;
const isText = (value: unknown): value is string =>
  typeof value === "string" && value !== "";
const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);
const textOr = <T>(value: unknown, fallback: T) =>
  isText(value) ? value : fallback;
const numberOr = <T>(value: unknown, fallback: T) =>
  isNumber(value) ? value : fallback;
// 會直接放進 <img src>，只收 https
const thumbOr = <T>(value: unknown, fallback: T) =>
  isText(value) && value.startsWith("https://") ? value : fallback;
const rows = (value: unknown) =>
  (Array.isArray(value) ? value : []).filter(
    (row): row is Json => typeof row === "object" && row !== null,
  );

const hasArtworkId = (row: Json): row is Json & ArtworkId =>
  isText(row.site) && isText(row.authorId) && isText(row.artworkId);

const statuses = new Set<unknown>([
  "queued",
  "done",
  "exists",
  "forbidden",
  "failed",
] satisfies RetrieveRecord["status"][]);

/** 第 1 版的收藏集內容，換成記在作品上 */
const legacyMemberships = (collections: Json[], exportedAt: number) =>
  groupMemberships(
    collections.flatMap((collection) =>
      rows(collection.items)
        .filter(hasArtworkId)
        .map(({ site, authorId, artworkId, addedAt }) => ({
          id: collection.id as string,
          site,
          authorId,
          artworkId,
          addedAt: numberOr(addedAt, exportedAt),
        })),
    ),
  );

/** 讀取匯出的檔案。檔案可能被改過，欄位逐一檢查，壞掉的那幾筆略過 */
export function parseBackup(text: string): Backup {
  let file: Json;
  try {
    file = JSON.parse(text) as Json;
  } catch {
    throw new BackupError("這不是抓圖器匯出的檔案");
  }
  if (file?.format !== format || !isNumber(file.version))
    throw new BackupError("這不是抓圖器匯出的檔案");
  if (file.version > version)
    throw new BackupError("這個檔案來自較新的版本，請先更新 App");

  const exportedAt = numberOr(file.exportedAt, 0);
  const collections = rows(file.collections).filter(
    (row) => isText(row.id) && isText(row.name),
  );
  const collectionIds = new Set(collections.map((row) => row.id));
  const legacy =
    file.version === 1 ? legacyMemberships(collections, exportedAt) : undefined;
  const favorites = rows(file.favorites)
    .filter(hasArtworkId)
    .map((row): BackupFavorite => ({
      site: row.site,
      authorId: row.authorId,
      artworkId: row.artworkId,
      title: textOr(row.title, "未命名作品"),
      authorName: textOr(row.authorName, ""),
      thumb: thumbOr(row.thumb, null),
      width: numberOr(row.width, null),
      height: numberOr(row.height, null),
      pageCount: numberOr(row.pageCount, 1),
      isAnimated: row.isAnimated === true,
      isR18: row.isR18 === true,
      addedAt: numberOr(row.addedAt, exportedAt),
      collections:
        legacy?.get(idKey(row)) ??
        rows(row.collections)
          .filter(({ id }) => collectionIds.has(id))
          .map(({ id, addedAt }) => ({
            id: id as string,
            addedAt: numberOr(addedAt, exportedAt),
          })),
    }));
  return {
    exportedAt,
    favorites,
    collections: collections.map((row) => ({
      id: row.id as string,
      name: row.name as string,
      createdAt: numberOr(row.createdAt, exportedAt),
    })),
    retrieves: rows(file.retrieves)
      .filter(
        (row) =>
          isText(row.site) && isText(row.artworkId) && statuses.has(row.status),
      )
      .map((row) => ({
        site: row.site as string,
        artworkId: row.artworkId as string,
        status: row.status as RetrieveRecord["status"],
        createdAt: numberOr(row.createdAt, exportedAt),
        path:
          isText(row.path) && /^(\/[\w-]+){3}$/.test(row.path)
            ? row.path
            : undefined,
        message: textOr(row.message, undefined),
        title: textOr(row.title, undefined),
        authorName: textOr(row.authorName, undefined),
        thumb: thumbOr(row.thumb, undefined),
        isR18: typeof row.isR18 === "boolean" ? row.isR18 : undefined,
      })),
  };
}

/**
 * 併進現有的資料，不會刪掉任何東西；手機上已經有的保留原樣，刪除過的會恢復。
 * 收藏集先比對 ID，再比對名稱，同名的合在一起。
 */
export async function importLibrary(
  db: Database,
  backup: Backup,
  now = Date.now(),
) {
  const local = await readLibrary(db);
  const localFavorites = new Map(
    local.favorites.map((item) => [idKey(item), item.collections]),
  );
  const localRetrieves = new Map(
    local.retrieves.map((record) => [retrieveKey(record), record.createdAt]),
  );
  const favorites = backup.favorites.filter(
    (item) => !localFavorites.has(idKey(item)),
  );
  // 同一件兩邊都抓過時留比較新的
  const retrieves = backup.retrieves.filter(
    (record) =>
      record.createdAt > (localRetrieves.get(retrieveKey(record)) ?? -1),
  );
  const collections: Statement[] = [];
  // 檔案裡的收藏集在這支手機上是哪一個
  const targets = new Map<string, string>();
  for (const collection of backup.collections) {
    const same =
      local.collections.find(({ id }) => id === collection.id) ??
      local.collections.find(({ name }) => name === collection.name);
    targets.set(collection.id, same?.id ?? collection.id);
    if (!same) collections.push(upsertCollection(collection, now));
  }
  const memberships = backup.favorites.flatMap((item) => {
    const existing = localFavorites.get(idKey(item)) ?? [];
    return item.collections
      .map(({ id, addedAt }) => ({ id: targets.get(id)!, addedAt }))
      .filter(({ id }) => !existing.some((current) => current.id === id))
      .map(({ id, addedAt }) => upsertCollectionItem(id, item, addedAt, now));
  });
  await db.batch([
    ...favorites.map((item) => upsertFavorite(item, now)),
    ...collections,
    ...memberships,
    ...retrieves.map(upsertRetrieve),
  ]);
  return { favorites: favorites.length, retrieves: retrieves.length };
}
