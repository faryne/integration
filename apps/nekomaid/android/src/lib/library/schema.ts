/**
 * 每個元素是一個版本要執行的 SQL，依序套用。發佈過的版本不能再改，要改資料表就往後加。
 *
 * 收藏以「來源站／畫師／作品」辨識，跟網站會員的 users_fav_artworks 相同；收藏集用 UUID，兩支手機各自新增也不會撞號。
 * 收藏與收藏集刪除時只記 deleted_at：將來跟網站同步時，才分得出「刪掉了」和「還沒同步過」。
 * 時間一律是 Unix 毫秒。
 */
export const migrations: string[][] = [
  [
    `CREATE TABLE favorites (
      site TEXT NOT NULL,
      author_id TEXT NOT NULL,
      artwork_id TEXT NOT NULL,
      title TEXT NOT NULL,
      author_name TEXT NOT NULL,
      thumb TEXT,
      width INTEGER,
      height INTEGER,
      page_count INTEGER NOT NULL,
      is_animated INTEGER NOT NULL,
      is_r18 INTEGER NOT NULL,
      added_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      deleted_at INTEGER,
      PRIMARY KEY (site, author_id, artwork_id)
    )`,
    `CREATE INDEX favorites_added_at ON favorites (added_at)`,
    `CREATE TABLE collections (
      id TEXT NOT NULL PRIMARY KEY,
      name TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      deleted_at INTEGER
    )`,
    `CREATE TABLE collection_items (
      collection_id TEXT NOT NULL,
      site TEXT NOT NULL,
      author_id TEXT NOT NULL,
      artwork_id TEXT NOT NULL,
      added_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      deleted_at INTEGER,
      PRIMARY KEY (collection_id, site, author_id, artwork_id)
    )`,
    `CREATE INDEX collection_items_artwork ON collection_items (site, author_id, artwork_id)`,
    // 抓圖紀錄只屬於這支手機，不會同步，所以清除時直接刪掉
    `CREATE TABLE retrieves (
      site TEXT NOT NULL,
      artwork_id TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      path TEXT,
      message TEXT,
      title TEXT,
      author_name TEXT,
      thumb TEXT,
      is_r18 INTEGER,
      PRIMARY KEY (site, artwork_id)
    )`,
  ],
];
