package storyteller

import (
	storytellerModel "faryne.dev/model/entity/storyteller"
)

// 讀者工作台（書架）用的查詢。都是「一次撈完多部作品／多位作者」的批次查詢，
// 避免書架上有幾部作品就查幾次。

// StoryReadingRecordsByUser 取這個帳號所有「章節」的閱讀紀錄。
// 設定（Lore）的閱讀紀錄不影響書架狀態，所以不撈。
func (r *Repository) StoryReadingRecordsByUser(userID uint64) ([]storytellerModel.ReadingRecord, error) {
	rows := make([]storytellerModel.ReadingRecord, 0)
	err := r.db.Where("user_id = ? AND target_type = ?", userID, storytellerModel.ReadingTargetStory).Find(&rows).Error
	return rows, err
}

// PublishedStoryRows 取多部作品目前對讀者可見的章節（條件跟 PublishedStories 一致：
// 狀態為完成、不是冊、沒刪除、所屬冊也已完成），只拿算書架狀態需要的欄位。
func (r *Repository) PublishedStoryRows(projectIDs []uint64) ([]storytellerModel.LibraryStoryRow, error) {
	rows := make([]storytellerModel.LibraryStoryRow, 0)
	if len(projectIDs) == 0 {
		return rows, nil
	}
	err := r.db.
		Table("storyteller_stories AS stories").
		Joins("LEFT JOIN storyteller_stories AS parent ON parent.id = stories.parent_id").
		Where("stories.project_id IN ? AND stories.status = ? AND stories.is_volume = 0 AND stories.is_deleted = 0 AND stories.deleted_at IS NULL", projectIDs, storytellerModel.StoryStatusCompleted).
		Where("stories.parent_id IS NULL OR parent.status = ?", storytellerModel.StoryStatusCompleted).
		Select("stories.id, stories.public_id, stories.project_id, stories.title, stories.first_published_at").
		Scan(&rows).Error
	return rows, err
}

// LatestAuthorPosts 取每個身份最新一則未刪除的貼文（一個身份最多一筆）。
func (r *Repository) LatestAuthorPosts(keys []storytellerModel.AuthorIdentityKey) ([]storytellerModel.AuthorPost, error) {
	rows := make([]storytellerModel.AuthorPost, 0, len(keys))
	if len(keys) == 0 {
		return rows, nil
	}
	pairs := make([][]interface{}, 0, len(keys))
	for _, key := range keys {
		pairs = append(pairs, []interface{}{key.UserID, key.ProfileID})
	}
	latestIDs := r.db.Model(&storytellerModel.AuthorPost{}).
		Select("MAX(id)").
		Where("(user_id, profile_id) IN ? AND is_deleted = 0", pairs).
		Group("user_id, profile_id")
	err := r.db.Where("id IN (?)", latestIDs).Find(&rows).Error
	return rows, err
}

// BookmarkProjectIDs 回傳這個帳號有書籤的作品 id，依「最近加書籤的作品在前」排。
// 已刪除章節上的書籤不算（跟 ProjectStoryBookmarks 的條件一致）。
func (r *Repository) BookmarkProjectIDs(userID uint64) ([]uint64, error) {
	ids := make([]uint64, 0)
	err := r.db.
		Table("storyteller_story_bookmarks AS bookmarks").
		Joins("INNER JOIN storyteller_stories AS stories ON stories.id = bookmarks.story_id").
		Where("bookmarks.user_id = ? AND stories.is_deleted = 0 AND stories.deleted_at IS NULL", userID).
		Group("stories.project_id").
		Order("MAX(bookmarks.created_at) DESC, stories.project_id DESC").
		Pluck("stories.project_id", &ids).Error
	return ids, err
}
