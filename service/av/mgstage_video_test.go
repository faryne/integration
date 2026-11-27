package av

import (
	"slices"
	"testing"

	avEntity "faryne.dev/model/entity/opendata/av"
	"faryne.dev/service/mgstage"
)

func TestMGStageToVideo(t *testing.T) {
	p := mgstage.Product{
		No:      "ABF-012",
		Title:   "帰省した童貞の僕を痴女ってくる 小悪魔いとこ 七嶋舞【MGSだけのおまけ映像付き+15分】",
		URL:     "https://www.mgstage.com/product/product_detail/ABF-012/",
		VodDate: "2023/07/27",
		Genres:  []string{"単体作品", "MGSだけのおまけ映像付き", "痴女"},
		Images:  []mgstage.Image{{Thumb: "t0", Preview: "p0"}},
	}
	v := mgstageToVideo(p, map[string]bool{"単体作品": true, "痴女": true})
	checks := map[string][2]string{
		"no":       {v.No, "abf-012"},
		"maker_no": {v.MakerNo, "ABF-012"},
		"title":    {v.Title, "帰省した童貞の僕を痴女ってくる 小悪魔いとこ 七嶋舞"},
		"source":   {v.Source, avEntity.VideoSourceMGStage},
	}
	for name, c := range checks {
		if c[0] != c[1] {
			t.Errorf("%s = %q, want %q", name, c[0], c[1])
		}
	}
	// FANZA 用過的ジャンル才進 tags，其他留在 source_tags
	if !slices.Equal(v.Tags, []string{"単体作品", "痴女"}) || !slices.Equal(v.SourceTags, []string{"MGSだけのおまけ映像付き"}) {
		t.Errorf("tags = %v, source_tags = %v", v.Tags, v.SourceTags)
	}
	// 沒有值的欄位寫成 []，跟 DMM 文件一致
	if v.Actresses == nil || v.Directors == nil {
		t.Error("empty fields should be [] not null")
	}
	if len(v.Images) != 1 || v.Images[0].Preview != "p0" {
		t.Errorf("images = %v", v.Images)
	}
}
