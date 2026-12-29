import type { Database, Statement } from "@app/lib/library/database.ts";
import type { ArtworkId } from "@app/lib/library/favorites.ts";

export interface Collection {
  id: string;
  name: string;
  /** 看得到的作品數；沒開 R18 時不含 R18 */
  count: number;
  /** 最近放進去那件的縮圖 */
  cover: string | null;
}

export function listCollections(db: Database, showR18: boolean) {
  const visible = `FROM collection_items i JOIN favorites f
    ON f.site = i.site AND f.author_id = i.author_id AND f.artwork_id = i.artwork_id
    WHERE i.collection_id = c.id AND i.deleted_at IS NULL AND f.deleted_at IS NULL
    ${showR18 ? "" : "AND f.is_r18 = 0"}`;
  return db.query<Collection>(
    `SELECT c.id, c.name, (SELECT COUNT(*) ${visible}) AS count,
      (SELECT f.thumb ${visible} ORDER BY i.added_at DESC LIMIT 1) AS cover
     FROM collections c WHERE c.deleted_at IS NULL ORDER BY c.created_at DESC`,
  );
}

/** 作品目前放在哪些收藏集 */
export async function collectionIdsOf(db: Database, id: ArtworkId) {
  const rows = await db.query<{ id: string }>(
    `SELECT collection_id AS id FROM collection_items
     WHERE site = ? AND author_id = ? AND artwork_id = ? AND deleted_at IS NULL`,
    id.site,
    id.authorId,
    id.artworkId,
  );
  return rows.map((row) => row.id);
}

/** 新增或蓋掉同一個；刪除過的會恢復 */
export const upsertCollection = (
  { id, name, createdAt }: { id: string; name: string; createdAt: number },
  now: number,
): Statement => [
  `INSERT OR REPLACE INTO collections (id, name, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, NULL)`,
  id,
  name,
  createdAt,
  now,
];

export const upsertCollectionItem = (
  collectionId: string,
  id: ArtworkId,
  addedAt: number,
  now: number,
): Statement => [
  `INSERT OR REPLACE INTO collection_items (collection_id, site, author_id, artwork_id, added_at, updated_at, deleted_at)
   VALUES (?, ?, ?, ?, ?, ?, NULL)`,
  collectionId,
  id.site,
  id.authorId,
  id.artworkId,
  addedAt,
  now,
];

export async function createCollection(
  db: Database,
  name: string,
  now = Date.now(),
) {
  const id = crypto.randomUUID();
  await db.batch([
    upsertCollection({ id, name: name.trim(), createdAt: now }, now),
  ]);
  return id;
}

export const renameCollection = (db: Database, id: string, name: string) =>
  db.batch([
    [
      `UPDATE collections SET name = ?, updated_at = ? WHERE id = ?`,
      name.trim(),
      Date.now(),
      id,
    ],
  ]);

/** 刪除收藏集；裡面的作品仍然是收藏 */
export function removeCollection(db: Database, id: string, now = Date.now()) {
  return db.batch([
    [
      `UPDATE collections SET deleted_at = ?, updated_at = ? WHERE id = ?`,
      now,
      now,
      id,
    ],
    [
      `UPDATE collection_items SET deleted_at = ?, updated_at = ? WHERE collection_id = ? AND deleted_at IS NULL`,
      now,
      now,
      id,
    ],
  ]);
}

export function setInCollection(
  db: Database,
  collectionId: string,
  id: ArtworkId,
  included: boolean,
  now = Date.now(),
) {
  if (included)
    return db.batch([upsertCollectionItem(collectionId, id, now, now)]);
  return db.batch([
    [
      `UPDATE collection_items SET deleted_at = ?, updated_at = ?
       WHERE collection_id = ? AND site = ? AND author_id = ? AND artwork_id = ?`,
      now,
      now,
      collectionId,
      id.site,
      id.authorId,
      id.artworkId,
    ],
  ]);
}
