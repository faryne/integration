package nekomaid

import (
	"slices"
	"strings"
)

// r18Tags 來源站用來標示限制級的標籤；Pixiv 的 R-18G（獵奇）作品不一定同時帶 R-18
var r18Tags = []string{"R-18", "R-18G"}

// HasR18Tag 標籤中有沒有限制級標籤（不分大小寫）
func HasR18Tag(tags []string) bool {
	return slices.ContainsFunc(tags, func(tag string) bool {
		return slices.ContainsFunc(r18Tags, func(r18 string) bool { return strings.EqualFold(tag, r18) })
	})
}
