package av

import (
	"slices"
	"testing"
)

func TestParseMakerNo(t *testing.T) {
	cases := map[string]string{
		"ABF-012":       "ABF-012",
		"406FSFST-007":  "FSFST-007",
		"774VRNC-111":   "VRNC-111",
		"259LUXU-1234":  "LUXU-1234",
		"002HODV-22136": "HODV-22136",
		"T28-555":       "T28-555",
		"PIRA-019ai":    "PIRA-019AI",
		"abw-60":        "ABW-060",
	}
	for in, want := range cases {
		k, ok := parseMakerNo(in)
		if !ok || k.String() != want {
			t.Errorf("parseMakerNo(%q) = %q, %v; want %q", in, k.String(), ok, want)
		}
	}
	for _, in := range []string{"", "ABF012", "118abw00060", "ABF-"} {
		if k, ok := parseMakerNo(in); ok {
			t.Errorf("parseMakerNo(%q) = %q, want fail", in, k.String())
		}
	}
}

func TestParseDMMNo(t *testing.T) {
	cases := map[string]string{
		"118abw00060":    "ABW-060",
		"118ABW00060":    "ABW-060",
		"1fsfst00007":    "FSFST-007",
		"h_237nact00198": "NACT-198",
		"phfs006":        "PHFS-006",
		"pira00019ai":    "PIRA-019AI",
		"hodv22136":      "HODV-22136",
	}
	for in, want := range cases {
		k, ok := parseDMMNo(in)
		if !ok || k.String() != want {
			t.Errorf("parseDMMNo(%q) = %q, %v; want %q", in, k.String(), ok, want)
		}
	}
}

// 同一部片：MGStage 品番跟 DMM 內部番號（maker_no 是空的舊文件）要得到一樣的 key
func TestVideoMakerNoKeyMatchesAcrossSources(t *testing.T) {
	mgs, _ := parseMakerNo("406FSFST-007")
	for _, c := range [][2]string{{"FSFST-007", "1fsfst00007"}, {"", "1fsfst00007"}} {
		if k, ok := videoMakerNoKey(c[0], c[1]); !ok || k != mgs {
			t.Errorf("videoMakerNoKey(%q, %q) = %v, want %v", c[0], c[1], k, mgs)
		}
	}
	if got, want := mgs.dmmNoPatterns(), []string{"fsfst00007", "fsfst007"}; !slices.Equal(got, want) {
		t.Errorf("dmmNoPatterns = %v, want %v", got, want)
	}
}
