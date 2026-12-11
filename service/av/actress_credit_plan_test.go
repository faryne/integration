package av

import (
	"testing"

	avEntity "faryne.dev/model/entity/opendata/av"
	avRepo "faryne.dev/repository/av"
)

// 同一個 DMM ID 留最新配信那部的寫法，部數照算；ID 空字串、對不齊的跳過
func TestCollectCreditNames(t *testing.T) {
	found := map[int]creditName{}
	collectCreditNames([]avEntity.RawVideo{
		{Vid: 2, VodDate: "2026/12/10", Actresses: []string{"かがりみほ", "相楽杏"}, ActressIDs: []string{"26307", ""}},
		{Vid: 1, VodDate: "2008/07/07", Actresses: []string{"かがり美穂（みほ）"}, ActressIDs: []string{"26307", "99"}},
	}, found)
	if len(found) != 1 {
		t.Fatalf("found = %v", found)
	}
	if c := found[26307]; c.Name != "かがりみほ" || c.Count != 2 || len(c.Aliases) != 0 {
		t.Fatalf("26307 = %+v", c)
	}
}

func TestPlanCredits(t *testing.T) {
	xcity := avRepo.ActressKey{Domain: actressDomainXCity, ID: 1}
	known := actressKnownNames([]avEntity.DMMActress{
		{Domain: actressDomainXCity, ID: 1, Name: "相楽杏", Info: `{"aliases":["さがらあん"]}`},
	})
	overrides := `{"kana":"かがりみほ"}`
	p := planCredits(
		map[int]creditName{
			10: {AID: 10, Name: "かがりみほ"},                          // 新的：建
			11: {AID: 11, Name: "相楽杏"},                            // 本名已有人：不建
			12: {AID: 12, Name: "別人", Aliases: []string{"さがらあん"}}, // 別名已有人：不建
			13: {AID: 13, Name: "對照表"},                            // 對照表指定了：不建
			14: {AID: 14, Name: "已建"},                             // 已建：不動
		},
		known,
		map[string]avRepo.ActressKey{"13": xcity},
		map[int]avEntity.DMMActress{
			14: {Domain: avEntity.ActressDomainCredit, ID: 14, Name: "已建"},
			15: {Domain: avEntity.ActressDomainCredit, ID: 15, Name: "相楽杏"},                        // 名字被正式女優用掉：移除
			16: {Domain: avEntity.ActressDomainCredit, ID: 16, Name: "相楽杏", Overrides: &overrides}, // 有人改過：不動
		},
	)
	if len(p.Create) != 1 || p.Create[0].AID != 10 || p.Named != 2 || p.Mapped != 1 {
		t.Fatalf("create = %+v named = %d mapped = %d", p.Create, p.Named, p.Mapped)
	}
	if len(p.Retire) != 1 || p.Retire[0].Row.ID != 15 || p.Retire[0].Target != xcity {
		t.Fatalf("retire = %+v", p.Retire)
	}
	if len(p.Stuck) != 1 {
		t.Fatalf("stuck = %v", p.Stuck)
	}
}
