package av

import (
	"testing"
	"time"

	avEntity "faryne.dev/model/entity/opendata/av"
)

func TestVideoPointsPriority(t *testing.T) {
	now := time.Now()
	old := now.Add(-time.Hour)
	marks := []avEntity.JoyuVideoMark{
		{VideoNo: "a", Status: "watched", Rating: 1, UpdatedAt: &now},
		{VideoNo: "b", Status: "want", UpdatedAt: &old},
	}
	signal := func(no, action string) avEntity.JoyuVideoSignal {
		return avEntity.JoyuVideoSignal{VideoNo: no, Action: action, UpdatedAt: &old}
	}
	got := map[string]float64{}
	points := videoPoints(marks, []avEntity.JoyuVideoSignal{
		signal("a", "play"), signal("c", "skip"), signal("c", "play"), signal("d", "open"), signal("d", "skip"), signal("e", "open"),
	})
	for _, p := range points {
		got[p.no] = p.points
	}
	want := map[string]float64{"a": -3, "b": 2, "c": 2, "d": -1, "e": 0.5}
	for no, points := range want {
		if got[no] != points {
			t.Errorf("%s: got %v, want %v", no, got[no], points)
		}
	}
	if points[0].no != "a" {
		t.Errorf("最近的要在前面：%v", points)
	}
}

func TestDecayWeight(t *testing.T) {
	now := time.Now()
	if got := decayWeight(now.AddDate(0, 0, -180), now); got < 0.49 || got > 0.51 {
		t.Errorf("180 天要剩一半，got %v", got)
	}
}

func tagged(no string, tags ...string) avEntity.RawVideo {
	return avEntity.RawVideo{No: no, Thumb: "x", MakerNo: no, Actresses: []string{"女優" + no}, Tags: tags}
}

func tasteOf(p tasteProfile, tag string) float64 { return p.scores[tasteTerm{tasteTag, tag}] }

// 到處都有的標籤，就算喜歡的片都有也不算口味；少見卻常喜歡的才算
func TestBuildTasteBackground(t *testing.T) {
	var samples []tasteSample
	for range 5 {
		samples = append(samples, tasteSample{video: tagged("l", "常見", "少見", "4K"), points: 2, weight: 1})
	}
	for range 50 {
		samples = append(samples, tasteSample{video: tagged("b", "常見", "沒看過"), weight: 1})
	}
	p := buildTaste(samples)
	if tasteOf(p, "少見") < 5*max(tasteOf(p, "常見"), 0.01) {
		t.Errorf("少見 %v 要遠高於常見 %v", tasteOf(p, "少見"), tasteOf(p, "常見"))
	}
	if _, ok := p.scores[tasteTerm{tasteTag, "4K"}]; ok {
		t.Error("規格類標籤不該計分")
	}
	if got := p.top(tasteTag, 1, nil); len(got) != 1 || got[0].name != "少見" {
		t.Errorf("got %v", got)
	}
}

// 全部都是負分時，沒看過的東西不能因此變成「喜歡」
func TestBuildTasteOnlyDisliked(t *testing.T) {
	p := buildTaste([]tasteSample{
		{video: tagged("a", "討厭"), points: -1, weight: 1},
		{video: tagged("b", "沒看過"), weight: 1},
	})
	if tasteOf(p, "討厭") >= 0 || tasteOf(p, "沒看過") > 0 {
		t.Errorf("got %v", p.scores)
	}
	if got := p.top(tasteTag, 8, nil); len(got) != 0 {
		t.Errorf("got %v", got)
	}
}

func TestVideoTermsActress(t *testing.T) {
	v := avEntity.RawVideo{Actresses: []string{"同名"}, ActressIDs: []string{"12"}}
	if _, ok := videoTerms(v)[tasteTerm{tasteActress, "id:12"}]; !ok {
		t.Error("有 ID 時要用 ID")
	}
	v = avEntity.RawVideo{Actresses: []string{"a", "b", "c", "d", "e"}}
	if got := videoTerms(v); len(got) != 0 {
		t.Errorf("出演太多人不計女優，got %v", got)
	}
}
