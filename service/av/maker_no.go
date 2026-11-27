package av

import (
	"fmt"
	"regexp"
	"strconv"
	"strings"
)

var (
	// DMM 內部番號：選擇性的 h_<數字> 前綴、片商代碼數字、系列字母、序號、選擇性的字母後綴
	// （例：118abw00060、h_237nact00198、1fsfst00007、pira00019ai）
	dmmNoPattern = regexp.MustCompile(`^(?:h_\d+)?\d*([a-z]+)(\d+)([a-z]*)$`)
	// dmmNoPrefixPattern DMM 內部番號在系列字母之前的部分（h_237、118、空字串）
	dmmNoPrefixPattern = regexp.MustCompile(`^(?:h_\d+)?\d*`)
	// 官方番號（MGStage 品番、DMM maker_no）：選擇性的數字前綴、系列、-、序號、選擇性的後綴
	// （例：ABF-012、406FSFST-007、259LUXU-1234、T28-555、PIRA-019ai）
	makerNoPattern = regexp.MustCompile(`^\d*([A-Z][A-Z0-9]*)-(\d+)([A-Z]*)$`)
)

// makerNoKey 正規化後的番號，判斷 DMM 與 MGStage 是不是同一部用
type makerNoKey struct {
	Series string // 大寫，例 FSFST
	Num    int
	Suffix string // 大寫，通常是空字串
}

// String 官方番號格式：序號至少補到 3 位（FSFST-007）
func (k makerNoKey) String() string {
	return fmt.Sprintf("%s-%03d%s", k.Series, k.Num, k.Suffix)
}

// dmmNoPatterns DMM 內部番號可能的寫法（小寫）：序號補 5 位是主流、補 3 位是舊資料（phfs006）
func (k makerNoKey) dmmNoPatterns() []string {
	s, suf := strings.ToLower(k.Series), strings.ToLower(k.Suffix)
	return []string{fmt.Sprintf("%s%05d%s", s, k.Num, suf), fmt.Sprintf("%s%03d%s", s, k.Num, suf)}
}

// parseMakerNo 官方番號 → key。數字前綴（MGStage 的 406、259…）一律去掉：同一部片兩邊的前綴不同
// （MGStage 406FSFST-007 ＝ DMM 1fsfst00007），只有系列＋序號可以比
func parseMakerNo(s string) (makerNoKey, bool) {
	m := makerNoPattern.FindStringSubmatch(strings.ToUpper(strings.TrimSpace(s)))
	if m == nil {
		return makerNoKey{}, false
	}
	n, err := strconv.Atoi(m[2])
	if err != nil {
		return makerNoKey{}, false
	}
	// 數字開頭的系列（例：259LUXU 被 \d* 吃掉後剩 LUXU）已由 regexp 處理；系列本身含數字的（T28）保留
	return makerNoKey{Series: m[1], Num: n, Suffix: m[3]}, true
}

// parseDMMNo DMM 內部番號 → key（maker_no 是空字串的舊文件只能靠這個推）
func parseDMMNo(no string) (makerNoKey, bool) {
	m := dmmNoPattern.FindStringSubmatch(strings.ToLower(strings.TrimSpace(no)))
	if m == nil {
		return makerNoKey{}, false
	}
	n, err := strconv.Atoi(m[2])
	if err != nil {
		return makerNoKey{}, false
	}
	return makerNoKey{Series: strings.ToUpper(m[1]), Num: n, Suffix: strings.ToUpper(m[3])}, true
}

// videoMakerNoKey 一部既有影片的 key：有 maker_no 用 maker_no，沒有才從 DMM 內部番號推
func videoMakerNoKey(makerNo, no string) (makerNoKey, bool) {
	if k, ok := parseMakerNo(makerNo); ok {
		return k, true
	}
	return parseDMMNo(no)
}

// dmmNoPrefix DMM 內部番號在系列字母之前的前綴（小寫）：parseDMMNo 會丟掉它，補 maker_no 時要另外看它能不能丟
func dmmNoPrefix(no string) string {
	return dmmNoPrefixPattern.FindString(strings.ToLower(strings.TrimSpace(no)))
}
