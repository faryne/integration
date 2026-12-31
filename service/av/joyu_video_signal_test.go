package av

import (
	"errors"
	"slices"
	"testing"

	avEntity "faryne.dev/model/entity/opendata/av"
)

func TestNormalizeSignals(t *testing.T) {
	got, err := normalizeSignals([]avEntity.JoyuVideoSignalItem{
		{No: "MIDV00900", Action: "skip"},
		{No: "midv00900", Action: "skip"}, // 同一部同一種只留一筆
		{No: "midv00900", Action: "play"},
	})
	want := []avEntity.JoyuVideoSignalItem{{No: "midv00900", Action: "skip"}, {No: "midv00900", Action: "play"}}
	if err != nil || !slices.Equal(got, want) {
		t.Fatalf("got %v, %v", got, err)
	}
}

func TestNormalizeSignalsInvalid(t *testing.T) {
	ok := avEntity.JoyuVideoSignalItem{No: "midv00900", Action: "open"}
	cases := map[string][]avEntity.JoyuVideoSignalItem{
		"空的":    nil,
		"番號不對":  {ok, {No: "midv 900", Action: "open"}},
		"行為不對":  {ok, {No: "midv00900", Action: "want"}},
		"超過上限":  slices.Repeat([]avEntity.JoyuVideoSignalItem{ok}, joyuSignalBatchLimit+1),
		"沒有給行為": {{No: "midv00900"}},
	}
	for name, items := range cases {
		if _, err := normalizeSignals(items); !errors.Is(err, ErrSignalInvalid) {
			t.Errorf("%s: got %v", name, err)
		}
	}
}
