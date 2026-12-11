package av

import (
	"slices"
	"strconv"
	"strings"

	avEntity "faryne.dev/model/entity/opendata/av"
	avRepo "faryne.dev/repository/av"
)

// resolveActress 女優頁參數指到哪一位：xcity_id → manual_id → dmm_id（先查對照表，沒有再看是不是空白女優）的順序，第一個對得到的就是。
// 都對不到（含查詢失敗）回傳 nil，呼叫端照名字查，跟沒帶參數一樣
func resolveActress(xcityID, manualID int, dmmID string) *avEntity.DMMActress {
	var keys []avRepo.ActressKey
	if xcityID > 0 {
		keys = append(keys, avRepo.ActressKey{Domain: actressDomainXCity, ID: xcityID})
	}
	if manualID > 0 {
		keys = append(keys, avRepo.ActressKey{Domain: avEntity.ActressDomainManual, ID: manualID})
	}
	if dmmID = strings.TrimSpace(dmmID); dmmID != "" {
		if maps, err := avRepo.NewDMMActressMap().FindByDMMID(dmmID); err == nil && len(maps) > 0 {
			keys = append(keys, avRepo.ActressKey{Domain: maps[0].Domain, ID: maps[0].AID})
		}
		if aid, err := strconv.Atoi(dmmID); err == nil && aid > 0 {
			keys = append(keys, avRepo.ActressKey{Domain: avEntity.ActressDomainCredit, ID: aid})
		}
	}
	rows, err := avRepo.NewDMMActress().FindByKeys(keys)
	if err != nil {
		return nil
	}
	for _, k := range keys {
		for _, row := range rows {
			if row.Domain == k.Domain && row.ID == k.ID {
				return &row
			}
		}
	}
	return nil
}

// actressPageName 女優頁要列哪個名義的作品：網址上的名字是本名或她的別名就用網址的，否則用本名
func actressPageName(row avEntity.DMMActress, name string) string {
	if name = strings.TrimSpace(name); name != "" && slices.Contains(actressRowFields(row).Aliases, name) {
		return name
	}
	return row.Name
}

// actressVideoFilter 女優頁出演影片的條件，只列 name 這個名義（本名或其中一個別名）的作品，
// 「name（別名…）」的寫法也算。
// 同名女優靠對照表裡的 DMM 女優 ID 分開，但 2026-10-30 之前的影片沒有 actress_ids，只能照名字：
//   - 這位在對照表有 DMM ID：名字相符，而且 ID 相符或是沒有 actress_ids 的舊影片（OwnIDs）
//   - 這位沒有：名字相符，但排除同名其他女優在對照表裡的 ID（ClaimedIDs）
func actressVideoFilter(row avEntity.DMMActress, name string) (avEntity.VideoActressFilter, error) {
	f := avEntity.VideoActressFilter{Name: name}
	// 空白女優的 aid 就是 DMM 女優 ID，建的時候已確認沒有同名的人，不用查對照表
	if row.Domain == avEntity.ActressDomainCredit {
		f.OwnIDs = []string{strconv.Itoa(row.ID)}
		return f, nil
	}
	siblings, err := avRepo.NewDMMActress().FindByNames(actressSearchDomains, []string{name})
	if err != nil {
		return f, err
	}
	// MySQL collation 不分平假名／片假名（アイラ＝あいら），這裡再比一次完全相同的名字
	keys := []avRepo.ActressKey{{Domain: row.Domain, ID: row.ID}}
	for _, s := range siblings {
		if s.Name == name && (s.Domain != row.Domain || s.ID != row.ID) {
			keys = append(keys, avRepo.ActressKey{Domain: s.Domain, ID: s.ID})
		}
	}
	maps, err := avRepo.NewDMMActressMap().FindByActresses(keys)
	if err != nil {
		return f, err
	}
	for _, m := range maps {
		if m.Domain == row.Domain && m.AID == row.ID {
			f.OwnIDs = append(f.OwnIDs, m.DMMID)
		} else if !slices.Contains(f.ClaimedIDs, m.DMMID) {
			f.ClaimedIDs = append(f.ClaimedIDs, m.DMMID)
		}
	}
	// 自己有 DMM ID 時只看自己的，同名其他人的 ID 不用排除
	if len(f.OwnIDs) > 0 {
		f.ClaimedIDs = nil
	}
	return f, nil
}
