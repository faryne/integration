package av

import "testing"

// 番號一律存小寫，格式不對（空白、- 以外的符號、太長）回空字串
func TestNormalizeVideoNo(t *testing.T) {
	cases := map[string]string{
		" MIDV00900 ":                          "midv00900",
		"h_1234abc00001":                       "h_1234abc00001",
		"ABF-404":                              "abf-404", // MGStage 作品的 no 是品番
		"406FSFST-007":                         "406fsfst-007",
		"abf 404":                              "",
		"":                                     "",
		"a":                                    "",
		"<script>":                             "",
		"abcdefghijklmnopqrstuvwxyz0123456789": "",
	}
	for in, want := range cases {
		if got := normalizeVideoNo(in); got != want {
			t.Fatalf("%q: got %q, want %q", in, got, want)
		}
	}
}
