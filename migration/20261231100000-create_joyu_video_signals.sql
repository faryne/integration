-- +migrate Up
-- joyu 行為紀錄：找配菜的跳過，以及點開影片、按播放；給口味推薦用（只有 Firebase uid，不存帳號資料）。
-- 同一人、同一部、同一種行為只有一列，再發生就更新次數與時間；排程每天刪掉 180 天沒更新的
CREATE TABLE IF NOT EXISTS `joyu_video_signals` (
  `firebase_uid` VARCHAR(128) NOT NULL,
  `video_no` VARCHAR(32) NOT NULL COMMENT 'DMM 內部番號（小寫）',
  `action` VARCHAR(8) NOT NULL COMMENT 'skip 跳過 / open 點開 / play 播放',
  `hits` INT UNSIGNED NOT NULL DEFAULT 1 COMMENT '發生幾次',
  `created_at` DATETIME NOT NULL,
  `updated_at` DATETIME NOT NULL,
  PRIMARY KEY (`firebase_uid`, `video_no`, `action`),
  KEY `idx_uid_updated` (`firebase_uid`, `updated_at`),
  KEY `idx_updated` (`updated_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- +migrate Down
DROP TABLE IF EXISTS `joyu_video_signals`;
