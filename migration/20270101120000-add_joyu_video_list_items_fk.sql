-- +migrate Up
-- 片單內容一定要有對應的片單：加外鍵，片單刪掉時內容跟著刪。
-- 以前刪除片單與放片同時發生時，可能留下沒有片單的內容（孤兒），有的話外鍵會加不上去，所以先搬到備份表；
-- 執行前想先看有幾筆（只讀）：
--   SELECT i.list_id, COUNT(*) FROM joyu_video_list_items i LEFT JOIN joyu_video_lists l ON l.id = i.list_id
--   WHERE l.id IS NULL GROUP BY i.list_id;
CREATE TABLE IF NOT EXISTS `joyu_video_list_items_orphans` LIKE `joyu_video_list_items`;

INSERT IGNORE INTO `joyu_video_list_items_orphans` (`list_id`, `video_no`, `pinned_at`, `created_at`)
SELECT i.`list_id`, i.`video_no`, i.`pinned_at`, i.`created_at`
FROM `joyu_video_list_items` i LEFT JOIN `joyu_video_lists` l ON l.`id` = i.`list_id`
WHERE l.`id` IS NULL;

DELETE i FROM `joyu_video_list_items` i JOIN `joyu_video_list_items_orphans` o
  ON o.`list_id` = i.`list_id` AND o.`video_no` = i.`video_no`;

ALTER TABLE `joyu_video_list_items`
  ADD CONSTRAINT `fk_joyu_video_list_items_list` FOREIGN KEY (`list_id`) REFERENCES `joyu_video_lists` (`id`) ON DELETE CASCADE;

-- +migrate Down
ALTER TABLE `joyu_video_list_items` DROP FOREIGN KEY `fk_joyu_video_list_items_list`;

INSERT IGNORE INTO `joyu_video_list_items` (`list_id`, `video_no`, `pinned_at`, `created_at`)
SELECT `list_id`, `video_no`, `pinned_at`, `created_at` FROM `joyu_video_list_items_orphans`;

DROP TABLE IF EXISTS `joyu_video_list_items_orphans`;
