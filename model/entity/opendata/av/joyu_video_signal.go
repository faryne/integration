package av

import "time"

// 行為紀錄的種類（joyu）
const (
	VideoSignalSkip = "skip" // 找配菜左滑
	VideoSignalOpen = "open" // 點開影片
	VideoSignalPlay = "play" // 按播放
)

// JoyuVideoSignal 某人對一部影片做過的一種行為；同一種只有一列，再發生就更新次數與時間
type JoyuVideoSignal struct {
	FirebaseUID string     `gorm:"column:firebase_uid;primaryKey" json:"-"`
	VideoNo     string     `gorm:"column:video_no;primaryKey" json:"no"`
	Action      string     `gorm:"column:action;primaryKey" json:"action"`
	Hits        int        `gorm:"column:hits" json:"hits"`
	CreatedAt   *time.Time `gorm:"column:created_at" json:"created_at"`
	UpdatedAt   *time.Time `gorm:"column:updated_at" json:"updated_at"`
}

func (JoyuVideoSignal) TableName() string {
	return "joyu_video_signals"
}

// JoyuVideoSignalItem 一筆要記錄的行為
type JoyuVideoSignalItem struct {
	No     string `json:"no"`
	Action string `json:"action"`
}

// JoyuVideoSignalRequest 整批送出的行為
type JoyuVideoSignalRequest struct {
	Signals []JoyuVideoSignalItem `json:"signals"`
}
