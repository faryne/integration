package av

import (
	"slices"
	"strings"
	"testing"
	"time"

	avEntity "faryne.dev/model/entity/opendata/av"
)

func day(d int) *time.Time {
	t := time.Date(2026, 12, d, 0, 0, 0, 0, time.UTC)
	return &t
}

func TestOrderMarks(t *testing.T) {
	want := []avEntity.JoyuVideoMark{
		{VideoNo: "old", CreatedAt: day(1)}, {VideoNo: "soon", CreatedAt: day(9)}, {VideoNo: "new", CreatedAt: day(5)},
	}
	if got := orderMarks(want, map[string]bool{"soon": true}); !slices.Equal(got, []string{"new", "old", "soon"}) {
		t.Fatalf("等配信的要排在可以看的後面：%v", got)
	}
	watched := []avEntity.JoyuVideoMark{
		{VideoNo: "none", CreatedAt: day(9)}, {VideoNo: "five-old", Rating: 5, CreatedAt: day(1)},
		{VideoNo: "three", Rating: 3, CreatedAt: day(8)}, {VideoNo: "five-new", Rating: 5, CreatedAt: day(2)},
	}
	if got := orderMarks(watched, nil); !slices.Equal(got, []string{"five-new", "five-old", "three", "none"}) {
		t.Fatalf("評分高的在前：%v", got)
	}
}

func TestCompareListItems(t *testing.T) {
	items := []avEntity.JoyuVideoListItem{
		{VideoNo: "new", CreatedAt: *day(9)}, {VideoNo: "pin2", CreatedAt: *day(8), PinnedAt: day(12)},
		{VideoNo: "old", CreatedAt: *day(1)}, {VideoNo: "pin1", CreatedAt: *day(2), PinnedAt: day(11)},
	}
	slices.SortFunc(items, compareListItems)
	got := []string{}
	for _, i := range items {
		got = append(got, i.VideoNo)
	}
	if !slices.Equal(got, []string{"pin1", "pin2", "new", "old"}) {
		t.Fatalf("前排先放的在前，其他新加入的在前：%v", got)
	}
}

func TestWindow(t *testing.T) {
	nos := []string{"a", "b", "c", "d"}
	for _, c := range []struct {
		offset int
		want   string
	}{{0, "abc"}, {3, "d"}, {4, ""}, {99, ""}} {
		if got := strings.Join(window(nos, c.offset, 3), ""); got != c.want {
			t.Fatalf("offset %d: got %q, want %q", c.offset, got, c.want)
		}
	}
}

func TestNormalizeListName(t *testing.T) {
	if got, err := normalizeListName("  週末慢慢看 "); err != nil || got != "週末慢慢看" {
		t.Fatalf("got %q, %v", got, err)
	}
	for _, bad := range []string{"", "   ", strings.Repeat("片", 31)} {
		if _, err := normalizeListName(bad); err == nil {
			t.Fatalf("%q 應該不收", bad)
		}
	}
	if _, err := normalizeListName(strings.Repeat("片", 30)); err != nil {
		t.Fatal(err)
	}
}
