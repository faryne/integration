-- +migrate Up
-- 影片資料來源：既有的全部是 DMM；MGStage 獨家作品（DMM 沒有的）也寫進這張表，id 一樣當 ES document id。
-- MGStage 的 no 是品番原樣（例：ABF-012，一定有 -），DMM 的 no 不會有 -，所以兩邊共用 no 唯一鍵不會撞
ALTER TABLE `dmm`
    ADD COLUMN `source` VARCHAR(16) NOT NULL DEFAULT 'dmm' COMMENT '資料來源：dmm／mgstage' AFTER `info`;

-- +migrate Down
ALTER TABLE `dmm`
    DROP COLUMN `source`;
