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
const version = 1;

type CollectionItem = ArtworkId & { addedAt: number };

interface BackupCollection {
  id: string;
  name: string;
  createdAt: number;
  items: CollectionItem[];
}

/** 匯出的檔案內容；只有目前看得到的資料，不含刪除過的 */
export interface Backup {
  exportedAt: number;
  favorites: Favorite[];
  collections: BackupCollection[];
  retrieves: RetrieveRecord[];
}

const idKey = ({ site, authorId, artworkId }: ArtworkId) =>
  `${site}/${authorId}/${artworkId}`;
const retrieveKey = ({ site, artworkId }: RetrieveRecord) =>
  `${site}/${artworkId}`;

async function readLibrary(db: Database) {
  const [favorites, collections, items, retrieves] = await Promise.all([
    db.query<FavoriteRow>(
      `SELECT ${favoriteColumns} FROM favorites f WHERE f.deleted_at IS NULL ORDER BY f.added_at DESC`,
    ),
    db.query<Omit<BackupCollection, "items">>(
      `SELECT id, name, created_at AS createdAt FROM collections WHERE deleted_at IS NULL ORDER BY created_at DESC`,
    ),
    db.query<CollectionItem & { collectionId: string }>(
      `SELECT collection_id AS collectionId, site, author_id AS authorId, artwork_id AS artworkId, added_at AS addedAt
       FROM collection_items WHERE deleted_at IS NULL ORDER BY added_at DESC`,
    ),
    listRetrieves(db),
  ]);
  return {
    favorites: favorites.map(toFavorite),
    collections: collections.map((collection) => ({
      ...collection,
      items: items
        .filter((item) => item.collectionId === collection.id)
        .map(({ site, authorId, artworkId, addedAt }) => ({
          site,
          authorId,
          artworkId,
          addedAt,
        })),
    })),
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
  const favorites = rows(file.favorites)
    .filter(hasArtworkId)
    .map((row): Favorite => ({
      site: row.site,
      authorId: row.authorId,
      artworkId: row.artworkId,
      title: textOr(row.title, "未命名作品"),
      authorName: textOr(row.authorName, `作者 ${row.authorId}`),
      thumb: thumbOr(row.thumb, null),
      width: numberOr(row.width, null),
      height: numberOr(row.height, null),
      pageCount: numberOr(row.pageCount, 1),
      isAnimated: row.isAnimated === true,
      isR18: row.isR18 === true,
      addedAt: numberOr(row.addedAt, exportedAt),
    }));
  const known = new Set(favorites.map(idKey));
  return {
    exportedAt,
    favorites,
    collections: rows(file.collections)
      .filter((row) => isText(row.id) && isText(row.name))
      .map((row) => ({
        id: row.id as string,
        name: row.name as string,
        createdAt: numberOr(row.createdAt, exportedAt),
        items: rows(row.items)
          .filter(hasArtworkId)
          .filter((item) => known.has(idKey(item)))
          .map((item) => ({
            site: item.site,
            authorId: item.authorId,
            artworkId: item.artworkId,
            addedAt: numberOr(item.addedAt, exportedAt),
          })),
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
  const localFavorites = new Set(local.favorites.map(idKey));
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
  const collections = backup.collections.flatMap((collection): Statement[] => {
    const same =
      local.collections.find(({ id }) => id === collection.id) ??
      local.collections.find(({ name }) => name === collection.name);
    const existing = new Set(same?.items.map(idKey));
    return [
      ...(same ? [] : [upsertCollection(collection, now)]),
      ...collection.items
        .filter((item) => !existing.has(idKey(item)))
        .map((item) =>
          upsertCollectionItem(
            same?.id ?? collection.id,
            item,
            item.addedAt,
            now,
          ),
        ),
    ];
  });
  await db.batch([
    ...favorites.map((item) => upsertFavorite(item, now)),
    ...collections,
    ...retrieves.map(upsertRetrieve),
  ]);
  return { favorites: favorites.length, retrieves: retrieves.length };
}
