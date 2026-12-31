-- +migrate Up
-- joyu.fyi 自己建的片單：跟想看／看過（joyu_video_marks）互不影響，一部片可以放進好幾個（只有 Firebase uid，不存帳號資料）
CREATE TABLE IF NOT EXISTS `joyu_video_lists` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `firebase_uid` VARCHAR(128) NOT NULL,
  `name` VARCHAR(30) NOT NULL,
  `created_at` DATETIME NOT NULL,
  `updated_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_uid` (`firebase_uid`, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `joyu_video_list_items` (
  `list_id` BIGINT UNSIGNED NOT NULL,
  `video_no` VARCHAR(32) NOT NULL COMMENT 'DMM 內部番號（小寫）',
  `pinned_at` DATETIME(3) NULL COMMENT '放到前排的時間，最多三部；NULL = 沒放前排',
  `created_at` DATETIME NOT NULL,
  PRIMARY KEY (`list_id`, `video_no`),
  KEY `idx_list_created` (`list_id`, `created_at`),
  KEY `idx_video` (`video_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- +migrate Down
DROP TABLE IF EXISTS `joyu_video_list_items`;
DROP TABLE IF EXISTS `joyu_video_lists`;
