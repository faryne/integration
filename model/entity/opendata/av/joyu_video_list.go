package av

import "time"

// JoyuVideoList 自己建的片單（joyu.fyi）；想看、看過是另外的內建片單，見 JoyuVideoMark
type JoyuVideoList struct {
	ID          int64     `gorm:"column:id;primaryKey"`
	FirebaseUID string    `gorm:"column:firebase_uid"`
	Name        string    `gorm:"column:name"`
	CreatedAt   time.Time `gorm:"column:created_at"`
	UpdatedAt   time.Time `gorm:"column:updated_at"`
}

func (JoyuVideoList) TableName() string {
	return "joyu_video_lists"
}

// JoyuVideoListItem 片單裡的一部；PinnedAt 有值表示放在前排
type JoyuVideoListItem struct {
	ListID    int64      `gorm:"column:list_id;primaryKey"`
	VideoNo   string     `gorm:"column:video_no;primaryKey"`
	PinnedAt  *time.Time `gorm:"column:pinned_at"`
	CreatedAt time.Time  `gorm:"column:created_at"`
}

func (JoyuVideoListItem) TableName() string {
	return "joyu_video_list_items"
}

// JoyuVideoListRequest 新增或改名；No 只有新增時有用，建好就順便放進去
type JoyuVideoListRequest struct {
	Name string `json:"name"`
	No   string `json:"no"`
}

// JoyuVideoListPinRequest 放到前排或拿下來
type JoyuVideoListPinRequest struct {
	Pinned bool `json:"pinned"`
}

// JoyuShelf 片單頁的一個片單：總數與前三部。內建片單的 ID 是 want／watched，自己建的是數字
type JoyuShelf struct {
	ID    string          `json:"id"`
	Name  string          `json:"name"`
	Total int             `json:"total"`
	Items []JoyuShelfItem `json:"items"`
}

// JoyuShelfItem 片單裡的一部；影片已經不在索引裡時 Video 為 nil（只有番號，讓人還能移除）
type JoyuShelfItem struct {
	No     string      `json:"no"`
	Pinned bool        `json:"pinned"`
	Video  *CleanVideo `json:"video"`
}

// JoyuShelfPage 展開片單時的一批
type JoyuShelfPage struct {
	Total int             `json:"total"`
	Items []JoyuShelfItem `json:"items"`
}
