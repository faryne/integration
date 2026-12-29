-- 舊作品補做 480 縮圖時，記錄原圖遺失或壞掉的作品；失敗滿 3 次就不再重試，免得每天都卡在同一批。

-- +migrate Up
CREATE TABLE `artwork_thumb480_failures` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `site` varchar(15) NOT NULL COMMENT '來源站：pixiv / nico / tinami',
  `author_id` varchar(32) NOT NULL COMMENT '畫師 ID',
  `artwork_id` varchar(32) NOT NULL COMMENT '作品 ID',
  `attempts` int(10) unsigned NOT NULL DEFAULT '1' COMMENT '失敗次數',
  `last_error` varchar(500) NOT NULL DEFAULT '' COMMENT '最後一次失敗的原因',
  `created_at` datetime NOT NULL,
  `updated_at` datetime NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_artwork` (`site`,`author_id`,`artwork_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='480 縮圖補做失敗的作品';

-- +migrate Down
DROP TABLE `artwork_thumb480_failures`;
