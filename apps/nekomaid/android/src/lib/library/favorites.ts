import type { NekomaidArtwork } from "@/types/nekomaid.ts";
import {
  artworkPhotoCount,
  isAnimatedArtwork,
  isR18Artwork,
  itemSite,
} from "@/helpers/nekomaid.ts";
import type { Database, Statement } from "@app/lib/library/database.ts";
import { artworkThumb } from "@app/lib/photo.ts";

export interface ArtworkId {
  site: string;
  authorId: string;
  artworkId: string;
}

/** 收藏的作品；連同列表要用的資料一起存，沒有網路也看得到清單 */
export interface Favorite extends ArtworkId {
  title: string;
  /** 查不到畫師名的是空字串 */
  authorName: string;
  thumb: string | null;
  width: number | null;
  height: number | null;
  pageCount: number;
  isAnimated: boolean;
  isR18: boolean;
  addedAt: number;
}

export type FavoriteRow = Omit<Favorite, "isAnimated" | "isR18"> & {
  isAnimated: number;
  isR18: number;
};

export const favoriteColumns = `f.site, f.author_id AS authorId, f.artwork_id AS artworkId, f.title,
  f.author_name AS authorName, f.thumb, f.width, f.height, f.page_count AS pageCount,
  f.is_animated AS isAnimated, f.is_r18 AS isR18, f.added_at AS addedAt`;

export const toFavorite = (row: FavoriteRow): Favorite => ({
  ...row,
  isAnimated: Boolean(row.isAnimated),
  isR18: Boolean(row.isR18),
});

export const artworkIdOf = (artwork: NekomaidArtwork): ArtworkId => ({
  site: itemSite(artwork),
  authorId: String(artwork.author_id),
  artworkId: artwork.artwork_id,
});

export function newFavorite(
  artwork: NekomaidArtwork,
  authorName: string,
  now = Date.now(),
): Favorite {
  const photo = artwork.photos[0];
  return {
    ...artworkIdOf(artwork),
    title: artwork.title || "未命名作品",
    authorName: authorName || artwork.author_name || "",
    thumb: artworkThumb(artwork) ?? null,
    width: photo?.width ?? null,
    height: photo?.height ?? null,
    pageCount: artworkPhotoCount(artwork),
    isAnimated: isAnimatedArtwork(artwork),
    isR18: isR18Artwork(artwork),
    addedAt: now,
  };
}

/** 新增或蓋掉同一件；刪除過的會恢復 */
export const upsertFavorite = (item: Favorite, now: number): Statement => [
  `INSERT OR REPLACE INTO favorites (site, author_id, artwork_id, title, author_name, thumb, width, height,
    page_count, is_animated, is_r18, added_at, updated_at, deleted_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
  item.site,
  item.authorId,
  item.artworkId,
  item.title,
  item.authorName,
  item.thumb,
  item.width,
  item.height,
  item.pageCount,
  Number(item.isAnimated),
  Number(item.isR18),
  item.addedAt,
  now,
];

export const addFavorite = (db: Database, item: Favorite) =>
  db.batch([upsertFavorite(item, Date.now())]);

/** 取消收藏，同時從所有收藏集拿掉 */
export function removeFavorite(db: Database, id: ArtworkId, now = Date.now()) {
  const key = [id.site, id.authorId, id.artworkId] as const;
  return db.batch(
    ["favorites", "collection_items"].map((table): Statement => [
      `UPDATE ${table} SET deleted_at = ?, updated_at = ?
       WHERE site = ? AND author_id = ? AND artwork_id = ? AND deleted_at IS NULL`,
      now,
      now,
      ...key,
    ]),
  );
}

/**
 * 打開作品時更新收藏裡存的資料：縮圖換成現在的（舊作品會陸續補上 480 px 版本），
 * 從列表收藏時還不知道的畫師名稱也補上。回傳有沒有改到
 */
export async function refreshFavorite(
  db: Database,
  { site, authorId, artworkId, thumb, authorName }: Favorite,
) {
  const where = `site = ? AND author_id = ? AND artwork_id = ? AND deleted_at IS NULL`;
  const key = [site, authorId, artworkId] as const;
  const [saved] = await db.query<{ thumb: string | null; authorName: string }>(
    `SELECT thumb, author_name AS authorName FROM favorites WHERE ${where}`,
    ...key,
  );
  if (!saved) return false;
  const next = {
    thumb: thumb ?? saved.thumb,
    authorName: saved.authorName || authorName,
  };
  if (next.thumb === saved.thumb && next.authorName === saved.authorName)
    return false;
  await db.batch([
    [
      `UPDATE favorites SET thumb = ?, author_name = ?, updated_at = ? WHERE ${where}`,
      next.thumb,
      next.authorName,
      Date.now(),
      ...key,
    ],
  ]);
  return true;
}

/** 所有收藏的「來源站/畫師/作品」，跟 lib/photo.ts 的 artworkKey 相同；給列表標示用 */
export async function favoriteKeys(db: Database) {
  const rows = await db.query<{ key: string }>(
    `SELECT site || '/' || author_id || '/' || artwork_id AS key FROM favorites WHERE deleted_at IS NULL`,
  );
  return new Set(rows.map((row) => row.key));
}

export async function isFavorite(db: Database, id: ArtworkId) {
  const rows = await db.query(
    `SELECT 1 FROM favorites WHERE site = ? AND author_id = ? AND artwork_id = ? AND deleted_at IS NULL`,
    id.site,
    id.authorId,
    id.artworkId,
  );
  return rows.length > 0;
}

/** 收藏列表，新收藏的在前；給 collectionId 就只列那個收藏集，依放進去的時間排。hidden 是因為沒開 R18 而沒列出的件數 */
export async function listFavorites(
  db: Database,
  {
    collectionId,
    showR18,
    limit,
    offset,
  }: {
    collectionId?: string;
    showR18: boolean;
    limit: number;
    offset: number;
  },
) {
  const source = collectionId
    ? `favorites f JOIN collection_items i
        ON i.site = f.site AND i.author_id = f.author_id AND i.artwork_id = f.artwork_id
       WHERE i.collection_id = ? AND i.deleted_at IS NULL AND`
    : `favorites f WHERE`;
  const filter = `${source} f.deleted_at IS NULL`;
  const args = collectionId ? [collectionId] : [];
  const [rows, [{ all, r18 }]] = await Promise.all([
    db.query<FavoriteRow>(
      `SELECT ${favoriteColumns} FROM ${filter} ${showR18 ? "" : "AND f.is_r18 = 0"}
       ORDER BY ${collectionId ? "i" : "f"}.added_at DESC, f.site, f.artwork_id LIMIT ? OFFSET ?`,
      ...args,
      limit,
      offset,
    ),
    db.query<{ all: number; r18: number }>(
      `SELECT COUNT(*) AS "all", COALESCE(SUM(f.is_r18), 0) AS r18 FROM ${filter}`,
      ...args,
    ),
  ]);
  const hidden = showR18 ? 0 : r18;
  return { items: rows.map(toFavorite), total: all - hidden, hidden };
}

/** 換成列表卡片用的作品格式 */
export const favoriteArtwork = (item: Favorite): NekomaidArtwork => ({
  site: item.site,
  author_id: item.authorId,
  author_name: item.authorName,
  artwork_id: item.artworkId,
  title: item.title,
  tags: [],
  thumb: item.thumb ?? undefined,
  photos: [
    {
      url: "",
      width: item.width ?? undefined,
      height: item.height ?? undefined,
    },
  ],
  photos_cnt: item.pageCount,
  is_animated: item.isAnimated,
  is_r18: item.isR18,
});
