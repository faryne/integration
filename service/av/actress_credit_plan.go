package av

import (
	"cmp"
	"maps"
	"slices"
	"strconv"
	"strings"

	avEntity "faryne.dev/model/entity/opendata/av"
	avRepo "faryne.dev/repository/av"
)

// 空白女優（domain credit）的判斷邏輯：只做計算、不碰 DB／ES，排程（actress_credit.go）照結果寫入。
// 規格見 DevelopDocuments/opendata/AV空白女優_2026-12-11.md

// creditName 出演名單上的一位：DMM 女優 ID＋最新一部影片上的寫法
type creditName struct {
	AID     int
	Name    string   // 本名（去掉括號別名）
	Aliases []string // 括號裡的別名
	Count   int      // 出現在幾部影片（dry-run 看分布用）
	date    string   // 這個寫法出自哪天配信的影片
	vid     int
}

// collectCreditNames 把一批影片的出演名單收進 into（actress_ids 與 actresses 依位置對齊，ID 空字串的跳過）。
// 同一個 DMM ID 在不同影片寫法不同（改名）時，留最新配信那部的寫法
func collectCreditNames(videos []avEntity.RawVideo, into map[int]creditName) {
	for _, v := range videos {
		for i, id := range v.ActressIDs {
			aid, err := strconv.Atoi(strings.TrimSpace(id))
			if err != nil || aid <= 0 || i >= len(v.Actresses) {
				continue
			}
			name, aliases := parseActressAlias(v.Actresses[i])
			if name == "" {
				continue
			}
			old, seen := into[aid]
			if seen && cmp.Or(cmp.Compare(old.date, v.VodDate), cmp.Compare(old.vid, v.Vid)) > 0 {
				old.Count++
				into[aid] = old
				continue
			}
			into[aid] = creditName{AID: aid, Name: name, Aliases: aliases, Count: old.Count + 1, date: v.VodDate, vid: v.Vid}
		}
	}
}

// creditRetire 要移除的空白女優，追蹤與討論改掛到 Target
type creditRetire struct {
	Row    avEntity.DMMActress
	Target avRepo.ActressKey
}

// creditPlan 這次要建、要移除的空白女優
type creditPlan struct {
	Found  int // 出演名單上的 DMM ID 數
	Create []creditName
	Retire []creditRetire
	Named  int // 名字（含括號別名）已經是 xcity／手動上稿女優的本名或別名，不建
	Mapped int // 對照表已經指定是哪一位，不建
	// Stuck 該移除但有人改過資料、或同名有好幾位分不出是誰：不自動處理，印出來給管理者看（domain-aid 名字）
	Stuck []string
}

// planCredits 算出要建、要移除的空白女優：
//   - known：xcity／手動上稿女優的本名與別名 → 是哪幾位（actressKnownNames）
//   - mapped：對照表 DMM ID → 指定的女優
//   - existing：已經建好的空白女優（aid → 資料列）
//
// 建：出演名單上有、還沒建過、對照表沒有、名字也沒有人用。已建的不改名、不覆寫。
// 移除：對照表後來指定了別人，或名字後來有一位 xcity／手動上稿女優在用；而且沒人改過資料（overrides 是 NULL）
func planCredits(found map[int]creditName, known map[string][]avRepo.ActressKey, mapped map[string]avRepo.ActressKey, existing map[int]avEntity.DMMActress) creditPlan {
	p := creditPlan{Found: len(found)}
	for _, c := range found {
		if _, ok := existing[c.AID]; ok {
			continue
		}
		if _, ok := mapped[strconv.Itoa(c.AID)]; ok {
			p.Mapped++
			continue
		}
		if len(knownOwners(known, append([]string{c.Name}, c.Aliases...))) > 0 {
			p.Named++
			continue
		}
		p.Create = append(p.Create, c)
	}
	slices.SortFunc(p.Create, func(a, b creditName) int { return a.AID - b.AID })

	for _, aid := range slices.Sorted(maps.Keys(existing)) {
		row := existing[aid]
		target, ok := mapped[strconv.Itoa(aid)]
		if !ok {
			owners := knownOwners(known, append([]string{row.Name}, actressRowFields(row).Aliases...))
			if len(owners) == 0 {
				continue
			}
			if len(owners) > 1 {
				p.Stuck = append(p.Stuck, actressKey(row.Domain, row.ID)+" "+row.Name+"（同名有好幾位）")
				continue
			}
			target = owners[0]
		}
		if row.Overrides != nil {
			p.Stuck = append(p.Stuck, actressKey(row.Domain, row.ID)+" "+row.Name+"（有人改過資料）")
			continue
		}
		p.Retire = append(p.Retire, creditRetire{Row: row, Target: target})
	}
	return p
}

// actressKnownNames xcity／手動上稿女優的本名與別名 → 是哪幾位
func actressKnownNames(rows []avEntity.DMMActress) map[string][]avRepo.ActressKey {
	out := map[string][]avRepo.ActressKey{}
	for _, row := range rows {
		key := avRepo.ActressKey{Domain: row.Domain, ID: row.ID}
		for _, n := range append([]string{row.Name}, actressRowFields(row).Aliases...) {
			if !slices.Contains(out[n], key) {
				out[n] = append(out[n], key)
			}
		}
	}
	return out
}

// knownOwners 這幾個名字分別屬於哪幾位（去重複）
func knownOwners(known map[string][]avRepo.ActressKey, names []string) []avRepo.ActressKey {
	var out []avRepo.ActressKey
	for _, n := range names {
		for _, k := range known[n] {
			if !slices.Contains(out, k) {
				out = append(out, k)
			}
		}
	}
	return out
}
