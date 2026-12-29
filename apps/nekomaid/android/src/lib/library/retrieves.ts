import type { Database, Statement } from "@app/lib/library/database.ts";
import type { RetrieveRecord } from "@app/lib/retrieveHistory.ts";

type RetrieveRow = {
  [Key in keyof RetrieveRecord]-?: RetrieveRecord[Key] | null;
} & Pick<RetrieveRecord, "site" | "artworkId" | "status" | "createdAt"> & {
    isR18: number | null;
  };

export const upsertRetrieve = (record: RetrieveRecord): Statement => [
  `INSERT OR REPLACE INTO retrieves (site, artwork_id, status, created_at, path, message, title, author_name, thumb, is_r18)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  record.site,
  record.artworkId,
  record.status,
  record.createdAt,
  record.path ?? null,
  record.message ?? null,
  record.title ?? null,
  record.authorName ?? null,
  record.thumb ?? null,
  record.isR18 === undefined ? null : Number(record.isR18),
];

/** 全部的抓圖紀錄，新的在前 */
export async function listRetrieves(db: Database): Promise<RetrieveRecord[]> {
  const rows = await db.query<RetrieveRow>(
    `SELECT site, artwork_id AS artworkId, status, created_at AS createdAt, path, message, title,
      author_name AS authorName, thumb, is_r18 AS isR18
     FROM retrieves ORDER BY created_at DESC`,
  );
  return rows.map((row) => ({
    site: row.site,
    artworkId: row.artworkId,
    status: row.status,
    createdAt: row.createdAt,
    path: row.path ?? undefined,
    message: row.message ?? undefined,
    title: row.title ?? undefined,
    authorName: row.authorName ?? undefined,
    thumb: row.thumb ?? undefined,
    isR18: row.isR18 === null ? undefined : Boolean(row.isR18),
  }));
}

export const clearRetrieves = (db: Database) =>
  db.batch([["DELETE FROM retrieves"]]);
