package storyteller

import (
	"fmt"
	"regexp"
	"strings"
)

// linkURIRegexp 比對內文裡讀者看得到的站內連結：設定連結 steamloom-lore://<lorePublicID>、
// 故事連結 steamloom-story://<storyPublicID>。兩者都是一般的連結 marker：
// ⟦a-<id> href="steamloom-lore://<id>"⟧文字⟦/a-<id>⟧；圖像作品的頁面說明存在 JSON 裡，
// 一樣直接掃原始字串就好（public_id 不會含引號）。
var linkURIRegexp = regexp.MustCompile(`steamloom-(lore|story)://([A-Za-z0-9._~-]+)`)

// linkPublicIDsFromContent 依種類拆出內文引用的設定與故事 public_id（已去重）
func linkPublicIDsFromContent(content string) (lores, stories []string) {
	for _, match := range linkURIRegexp.FindAllStringSubmatch(content, -1) {
		if match[1] == "lore" {
			lores = append(lores, match[2])
		} else {
			stories = append(stories, match[2])
		}
	}
	return uniqueStrings(lores), uniqueStrings(stories)
}

// validateLinkReferences 確認內文的設定／故事連結都指向同一個專案裡還在的設定或故事（冊不算故事）；
// 不檢查是否已公開——作者可以先寫連結、之後才公開，讀者端遇到未公開的目標只會顯示純文字。
// 回復舊版本（RevertStory／RevertLore）刻意不呼叫：舊版本可能連到後來刪掉的目標，讀者端一樣顯示純文字，
// 不該因此擋住回復。
func (s *Service) validateLinkReferences(projectID uint64, content string) error {
	loreIDs, storyIDs := linkPublicIDsFromContent(content)
	if len(loreIDs) == 0 && len(storyIDs) == 0 {
		return nil
	}
	stories, lores, err := s.repo.ProjectTargetTitles(projectID)
	if err != nil {
		return err
	}
	exists := make(map[string]bool, len(stories)+len(lores))
	for _, story := range stories {
		exists["story:"+story.PublicID] = true
	}
	for _, lore := range lores {
		exists["lore:"+lore.PublicID] = true
	}
	missing := []string{}
	for kind, ids := range map[string][]string{"lore": loreIDs, "story": storyIDs} {
		for _, id := range ids {
			if !exists[kind+":"+id] {
				missing = append(missing, kind+":"+id)
			}
		}
	}
	if len(missing) > 0 {
		return fmt.Errorf("link target not found in this project: %s", strings.Join(missing, ", "))
	}
	return nil
}

// validateContentReferences 一次檢查內文裡的資產與設定／故事連結
func (s *Service) validateContentReferences(projectID uint64, content string) error {
	if err := s.validateMarkdownAssetReferences(projectID, content); err != nil {
		return err
	}
	return s.validateLinkReferences(projectID, content)
}
