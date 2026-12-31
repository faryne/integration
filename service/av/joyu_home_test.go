package av

import (
	"encoding/json"
	"strings"
	"testing"

	avEntity "faryne.dev/model/entity/opendata/av"
)

// 只給月份（＋日）時：篩當月、那天以後，依生日日期排；joyu 首頁「近期生日」用
func TestBuildActressSearchQueryBirthMonthOnly(t *testing.T) {
	body, _ := json.Marshal(buildActressSearchQuery(avEntity.ActressQueryRequest{BirthMonth: 11, BirthDay: 8}, nil))
	s := string(body)
	for _, want := range []string{`{"term":{"birth_month":11}}`, `{"range":{"birth_day":{"gte":8}}}`, `"sort":[{"birth_day":{"order":"asc"}}`} {
		if !strings.Contains(s, want) {
			t.Fatalf("query missing %s: %s", want, s)
		}
	}
	// 有年份時維持原本的年月條件，不套用「某日以後」
	body, _ = json.Marshal(buildActressSearchQuery(avEntity.ActressQueryRequest{BirthYear: 1999, BirthMonth: 11}, nil))
	if strings.Contains(string(body), `"range":{"birth_day"`) {
		t.Fatalf("year+month query should not filter birth_day: %s", body)
	}
}

// 出生年份區間：0 是不限，排序維持預設的由新到舊
func TestBuildActressSearchQueryBirthYears(t *testing.T) {
	body, _ := json.Marshal(buildActressSearchQuery(avEntity.ActressQueryRequest{BirthYears: []int{1995, 2000}}, nil))
	if s := string(body); !strings.Contains(s, `{"range":{"birth_year":{"gte":1995,"lte":2000}}}`) || !strings.Contains(s, `{"birth_year":{"order":"desc"}}`) {
		t.Fatalf("unexpected query: %s", s)
	}
	body, _ = json.Marshal(buildActressSearchQuery(avEntity.ActressQueryRequest{BirthYears: []int{2000, 0}}, nil))
	if s := string(body); !strings.Contains(s, `{"range":{"birth_year":{"gte":2000}}}`) {
		t.Fatalf("unexpected query: %s", s)
	}
}
