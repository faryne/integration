package av

import (
	"testing"

	avEntity "faryne.dev/model/entity/opendata/av"
)

// 依「片商＋前綴」分組，樣本附推出來的官方番號；解析不了的另外計，字母後綴（AI 等）另外統計
func TestMakerNoFillSummary(t *testing.T) {
	s := newMakerNoFillSummary()
	for _, v := range []avEntity.RawVideo{
		{No: "118ABW00060", Makers: []string{"プレステージ"}},
		{No: "118abw00061", Makers: []string{"プレステージ"}},
		{No: "300mium00123", Makers: []string{"プレステージプレミアム"}},
		{No: "h_237nact00198"},
		{No: "61ap00020ai", Makers: []string{"メディアステーション"}},
		{No: "abc-123"},
	} {
		s.add(v)
	}
	if s.Total != 6 || s.Unparsed != 1 {
		t.Fatalf("total=%d unparsed=%d", s.Total, s.Unparsed)
	}
	if g := s.Groups[[2]string{"プレステージ", "118"}]; g == nil || g.Count != 2 || g.Samples[0] != "118ABW00060 → ABW-060" {
		t.Errorf("prestige group = %+v", g)
	}
	if s.PrefixKinds["數字前綴"] != 4 || s.PrefixKinds["h_ 前綴"] != 1 {
		t.Errorf("prefix kinds = %v", s.PrefixKinds)
	}
	if s.Groups[[2]string{"(無片商)", "h_237"}] == nil || s.Suffixes["AI"] != 1 {
		t.Errorf("groups = %v", s.Groups)
	}
}

// 寫入範圍：只有 Prestige、前綴 118、沒有字母後綴的才補
func TestMakerNoFillTarget(t *testing.T) {
	cases := map[string]struct {
		v    avEntity.RawVideo
		want string
	}{
		"prestige":        {avEntity.RawVideo{No: "118ABW00060", Makers: []string{"プレステージ"}}, "ABW-060"},
		"other maker 118": {avEntity.RawVideo{No: "118apr00001", Makers: []string{"ZETTON"}}, ""},
		"suffix":          {avEntity.RawVideo{No: "118esk00299re", Makers: []string{"プレステージ"}}, ""},
		"other prefix":    {avEntity.RawVideo{No: "300mium00123", Makers: []string{"プレステージ"}}, ""},
		"no maker":        {avEntity.RawVideo{No: "118abw00060"}, ""},
	}
	for name, c := range cases {
		if got, _ := makerNoFillTarget(c.v); got != c.want {
			t.Errorf("%s: got %q, want %q", name, got, c.want)
		}
	}
}
