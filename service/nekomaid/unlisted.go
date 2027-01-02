package nekomaid

import "strings"

// minorTerms 標題或標籤有這些字的 R18 作品，視為描繪未成年角色
var minorTerms = []string{"ロリ", "ショタ", "loli", "shota", "幼女", "幼男", "幼児", "幼兒", "小学生", "小學生", "女子小", "男子小", "中学生", "中學生", "女児", "男児", "児童", "蘿莉", "萝莉", "正太", "つるぺた", "ペド"}

// IsUnlisted 不主動提供給搜尋引擎的作品：描繪未成年角色的 R18 作品。
// 這類內容違反搜尋引擎的政策，在部分國家也違法；網站上照常看得到
func IsUnlisted(r18 bool, title string, tags []string) bool {
	if !r18 {
		return false
	}
	text := strings.ToLower(title + "\n" + strings.Join(tags, "\n"))
	for _, term := range minorTerms {
		if strings.Contains(text, term) {
			return true
		}
	}
	return false
}
