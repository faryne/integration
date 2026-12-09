package storyteller

import (
	"sort"
	"time"

	storytellerModel "faryne.dev/model/entity/storyteller"
)

// 讀者工作台的書架：把「我的追蹤」「繼續閱讀」「追蹤動態」併成一頁用的資料。
// 規格見 DevelopDocuments/storyteller/工作台角色切換與書架_2026-12-09.md。

// libraryAuthorExcerptRunes 是作者列上貼文摘要的長度上限。
const libraryAuthorExcerptRunes = 120

// libraryReadable：書架只列讀者點下去真的能讀的作品。
// 僅限連結（unlisted）要帶分享 token 才進得去，書架給不出能用的連結，所以跟私人一樣不列。
func libraryReadable(project *storytellerModel.Project) bool {
	return project.DeletedAt == nil && !project.IsDeleted && project.Visibility == storytellerModel.ProjectVisibilityPublic
}

// LibraryWorks 回傳書架的作品列：追蹤中的作品與讀過的作品的聯集，一部一列。
func (s *Service) LibraryWorks(userID uint64) ([]storytellerModel.LibraryWorkOutput, error) {
	followed, err := s.repo.FavoriteProjects(userID)
	if err != nil {
		return nil, err
	}
	records, err := s.repo.StoryReadingRecordsByUser(userID)
	if err != nil {
		return nil, err
	}

	// 追蹤中的排前面（保留「最近追蹤的在前」的順序），再補上只有閱讀紀錄的作品
	projects := make([]storytellerModel.Project, 0, len(followed))
	isFollowed := map[uint64]bool{}
	seen := map[uint64]bool{}
	for i := range followed {
		seen[followed[i].ID] = true
		if libraryReadable(&followed[i]) {
			isFollowed[followed[i].ID] = true
			projects = append(projects, followed[i])
		}
	}
	extraIDs := make([]uint64, 0)
	recordByStory := make(map[uint64]storytellerModel.ReadingRecord, len(records))
	for _, record := range records {
		recordByStory[record.TargetID] = record
		if !seen[record.ProjectID] {
			seen[record.ProjectID] = true
			extraIDs = append(extraIDs, record.ProjectID)
		}
	}
	extras, err := s.repo.ProjectsByIDs(extraIDs)
	if err != nil {
		return nil, err
	}
	for i := range extras {
		// 自己的作品不進自己的書架：作者用閱讀頁校稿也會留下閱讀紀錄
		if libraryReadable(&extras[i]) && extras[i].UserID != userID {
			projects = append(projects, extras[i])
		}
	}

	ids := make([]uint64, len(projects))
	for i := range projects {
		ids[i] = projects[i].ID
	}
	stories, err := s.repo.PublishedStoryRows(ids)
	if err != nil {
		return nil, err
	}
	storiesByProject := map[uint64][]storytellerModel.LibraryStoryRow{}
	for _, story := range stories {
		storiesByProject[story.ProjectID] = append(storiesByProject[story.ProjectID], story)
	}
	outputs, err := s.projectOutputs(projects, false)
	if err != nil {
		return nil, err
	}
	hidden, err := s.repo.FavoriteProjectHiddenFlags(userID, ids)
	if err != nil {
		return nil, err
	}

	works := make([]storytellerModel.LibraryWorkOutput, len(projects))
	for i := range projects {
		outputs[i].FavoriteHidden = hidden[projects[i].ID]
		works[i] = storytellerModel.LibraryWorkOutput{Project: outputs[i], Followed: isFollowed[projects[i].ID]}
		works[i].Status, works[i].LastRead, works[i].Update = libraryWorkState(works[i].Followed, storiesByProject[projects[i].ID], recordByStory)
	}
	// 排序：有更新（新章節新到舊）→ 讀過的（上次閱讀新到舊）→ 還沒讀的（維持追蹤順序）
	sort.SliceStable(works, func(a, b int) bool {
		rankA, timeA := libraryWorkOrder(&works[a])
		rankB, timeB := libraryWorkOrder(&works[b])
		if rankA != rankB {
			return rankA < rankB
		}
		return timeA.After(timeB)
	})
	return works, nil
}

// libraryWorkOrder 回傳排序用的（群組順位, 群組內比較的時間）。
func libraryWorkOrder(work *storytellerModel.LibraryWorkOutput) (int, time.Time) {
	switch {
	case work.Update != nil:
		return 0, work.Update.PublishedAt
	case work.LastRead != nil:
		return 1, work.LastRead.ReadAt
	case work.Status == storytellerModel.LibraryWorkUnread:
		return 3, time.Time{}
	}
	// 讀過、但讀過的章節都已下架：排在有閱讀位置的作品後面
	return 2, time.Time{}
}

// libraryWorkState 依「這部作品目前可見的章節」與「讀者的章節閱讀紀錄」算出狀態、上次讀到哪、新章節。
// stories 只含對讀者可見的章節，所以已下架章節的閱讀紀錄自然不會被算進來。
func libraryWorkState(followed bool, stories []storytellerModel.LibraryStoryRow, records map[uint64]storytellerModel.ReadingRecord) (storytellerModel.LibraryWorkStatus, *storytellerModel.LibraryReadOutput, *storytellerModel.LibraryUpdateOutput) {
	var lastRead *storytellerModel.LibraryReadOutput
	done := len(stories) > 0
	for _, story := range stories {
		record, read := records[story.ID]
		if !read || record.CompletedAt == nil {
			done = false
		}
		// updated_at 只在進度往前推時才更新，所以最大的那筆就是「真正最後在讀的那一話」
		if read && (lastRead == nil || record.UpdatedAt.After(lastRead.ReadAt)) {
			lastRead = &storytellerModel.LibraryReadOutput{StoryPublicID: story.PublicID, Title: story.Title, Progress: record.Progress, ReadAt: record.UpdatedAt}
		}
	}
	if lastRead == nil {
		if followed {
			return storytellerModel.LibraryWorkUnread, nil, nil
		}
		// 沒追蹤、讀過的章節又都下架了：作品照列，「讀到」留空
		return storytellerModel.LibraryWorkReading, nil, nil
	}
	// 新章節只算追蹤中的作品，而且要是「上次閱讀之後才發佈」的——
	// 不然追蹤一部長篇只讀到一半，後面每一話都會被當成更新
	if followed {
		var update *storytellerModel.LibraryUpdateOutput
		count := 0
		for _, story := range stories {
			if _, read := records[story.ID]; read || story.FirstPublishedAt == nil || !story.FirstPublishedAt.After(lastRead.ReadAt) {
				continue
			}
			count++
			if update == nil || story.FirstPublishedAt.Before(update.PublishedAt) {
				update = &storytellerModel.LibraryUpdateOutput{StoryPublicID: story.PublicID, Title: story.Title, PublishedAt: *story.FirstPublishedAt}
			}
		}
		if update != nil {
			update.Count = count
			return storytellerModel.LibraryWorkUpdated, lastRead, update
		}
	}
	if done {
		return storytellerModel.LibraryWorkDone, lastRead, nil
	}
	return storytellerModel.LibraryWorkReading, lastRead, nil
}

// LibraryAuthors 回傳書架的作者列：追蹤中的作者，各自掛最新一則貼文的摘要。
func (s *Service) LibraryAuthors(userID uint64) ([]storytellerModel.LibraryAuthorOutput, error) {
	favorites, outputs, err := s.favoriteAuthorRows(userID)
	if err != nil {
		return nil, err
	}
	keys := make([]storytellerModel.AuthorIdentityKey, len(favorites))
	for i, favorite := range favorites {
		keys[i] = storytellerModel.AuthorIdentityKey{UserID: favorite.AuthorUserID, ProfileID: favorite.AuthorProfileID}
	}
	posts, err := s.repo.LatestAuthorPosts(keys)
	if err != nil {
		return nil, err
	}
	latest := make(map[storytellerModel.AuthorIdentityKey]storytellerModel.AuthorPost, len(posts))
	for _, post := range posts {
		latest[post.Identity()] = post
	}
	freshSince := time.Now().AddDate(0, 0, -storytellerModel.LibraryAuthorFreshDays)
	authors := make([]storytellerModel.LibraryAuthorOutput, len(outputs))
	for i := range outputs {
		authors[i].FavoriteAuthorOutput = outputs[i]
		if post, ok := latest[keys[i]]; ok {
			authors[i].LatestPost = &storytellerModel.LibraryAuthorPostOutput{
				PublicID:  post.PublicID,
				Excerpt:   maskedExcerpt(post.Body, libraryAuthorExcerptRunes),
				CreatedAt: post.CreatedAt,
				Fresh:     post.CreatedAt.After(freshSince),
			}
		}
	}
	return authors, nil
}

// LibraryBookmarks 回傳書籤總覽：讀者所有的書籤，依作品分組（最近加書籤的作品在前）。
// 只列讀者現在還讀得到的作品，規則跟書架一致。
func (s *Service) LibraryBookmarks(userID uint64) ([]storytellerModel.LibraryBookmarkGroupOutput, error) {
	ids, err := s.repo.BookmarkProjectIDs(userID)
	if err != nil {
		return nil, err
	}
	rows, err := s.repo.ProjectsByIDs(ids)
	if err != nil {
		return nil, err
	}
	// ProjectsByIDs 不保證順序，照 ids（最近加書籤在前）重排，順便濾掉讀不到的作品
	byID := make(map[uint64]storytellerModel.Project, len(rows))
	for _, row := range rows {
		byID[row.ID] = row
	}
	projects := make([]storytellerModel.Project, 0, len(rows))
	for _, id := range ids {
		if project, ok := byID[id]; ok && libraryReadable(&project) {
			projects = append(projects, project)
		}
	}
	outputs, err := s.projectOutputs(projects, false)
	if err != nil {
		return nil, err
	}
	groups := make([]storytellerModel.LibraryBookmarkGroupOutput, len(projects))
	for i := range projects {
		bookmarks, err := s.storyBookmarkOutputs(userID, projects[i].ID)
		if err != nil {
			return nil, err
		}
		groups[i] = storytellerModel.LibraryBookmarkGroupOutput{Project: outputs[i], Bookmarks: bookmarks}
	}
	return groups, nil
}
