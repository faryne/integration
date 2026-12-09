package storyteller

import "time"

// 讀者工作台（書架）的輸出型別。書架把「追蹤的作品」與「讀過的作品」併成一份列表，
// 一部作品一列，同時帶：有沒有追蹤、讀到哪、有沒有新章節。

// LibraryWorkStatus 是書架上一部作品的狀態，由後端算好；前端只負責顯示與篩選。
type LibraryWorkStatus string

const (
	// LibraryWorkUpdated：追蹤中、讀過、而且有「晚於上次閱讀才發佈」的章節。
	// 讀過但沒追蹤的作品不會是這個狀態；設定（Lore）的更新也不算。
	LibraryWorkUpdated LibraryWorkStatus = "updated"
	// LibraryWorkReading：讀過、還沒讀完，也沒有新章節。
	LibraryWorkReading LibraryWorkStatus = "reading"
	// LibraryWorkUnread：追蹤了但還沒讀過任何一話。
	LibraryWorkUnread LibraryWorkStatus = "unread"
	// LibraryWorkDone：所有已發佈的章節都讀完了。
	LibraryWorkDone LibraryWorkStatus = "done"
)

// LibraryAuthorFreshDays：作者最新一則貼文在這幾天內就標「有新貼文」
// （貼文沒有已讀狀態，只能用時間判斷）。
const LibraryAuthorFreshDays = 7

// LibraryStoryRow 是算書架狀態用的章節輕量列，刻意不帶內文。
// FirstPublishedAt 為 nil 代表還沒被發佈排程標記過，這種章節不會被當成新章節。
type LibraryStoryRow struct {
	ID               uint64     `gorm:"column:id"`
	PublicID         string     `gorm:"column:public_id"`
	ProjectID        uint64     `gorm:"column:project_id"`
	Title            string     `gorm:"column:title"`
	FirstPublishedAt *time.Time `gorm:"column:first_published_at"`
}

// LibraryReadOutput 是「上次讀到哪一話」。
type LibraryReadOutput struct {
	StoryPublicID string    `json:"story_public_id"`
	Title         string    `json:"title"`
	Progress      uint8     `json:"progress"`
	ReadAt        time.Time `json:"read_at"`
}

// LibraryUpdateOutput 是新章節：指向最早的那一話（接著讀的順序），Count 是新章節總數。
type LibraryUpdateOutput struct {
	StoryPublicID string    `json:"story_public_id"`
	Title         string    `json:"title"`
	PublishedAt   time.Time `json:"published_at"`
	Count         int       `json:"count"`
}

// LibraryWorkOutput 是書架「作品」分頁的一列。
type LibraryWorkOutput struct {
	Project  ProjectOutput        `json:"project"`
	Followed bool                 `json:"followed"`
	Status   LibraryWorkStatus    `json:"status"`
	LastRead *LibraryReadOutput   `json:"last_read,omitempty"`
	Update   *LibraryUpdateOutput `json:"update,omitempty"`
}

// LibraryAuthorPostOutput 是作者最新一則貼文的摘要（劇透／R18 已遮蔽）。
type LibraryAuthorPostOutput struct {
	PublicID  string    `json:"public_id"`
	Excerpt   string    `json:"excerpt"`
	CreatedAt time.Time `json:"created_at"`
	Fresh     bool      `json:"fresh"`
}

// LibraryAuthorOutput 是書架「作者」分頁的一列：追蹤的作者＋最新一則貼文。
type LibraryAuthorOutput struct {
	FavoriteAuthorOutput
	LatestPost *LibraryAuthorPostOutput `json:"latest_post,omitempty"`
}

// LibraryBookmarkGroupOutput 是書籤總覽的一組：一部作品與讀者在這部作品底下的所有書籤。
type LibraryBookmarkGroupOutput struct {
	Project   ProjectOutput         `json:"project"`
	Bookmarks []StoryBookmarkOutput `json:"bookmarks"`
}
