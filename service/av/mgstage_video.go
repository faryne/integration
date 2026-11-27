package av

import (
	"context"
	"regexp"
	"strings"

	avEntity "faryne.dev/model/entity/opendata/av"
	avRepo "faryne.dev/repository/av"
	"faryne.dev/service/dmm"
	"faryne.dev/service/mgstage"
)

// mgstageTitleSuffix MGStage 專屬的標題後綴（例：【MGSだけのおまけ映像付き+15分】），跟作品本身無關
var mgstageTitleSuffix = regexp.MustCompile(`\s*【MGSだけ[^】]*】`)

// mgstageToVideo MGStage 商品頁 → ES 文件（跟 DMM 同格式）。
// knownTags 是 FANZA 用過的標籤：ジャンル在裡面的才進 tags，其他放 source_tags 不對外顯示，免得標籤頁混進另一套詞彙。
// 沒有 DMM 女優 ID，actress_ids 不寫：女優頁會走「舊資料只比名字」的規則撈到
func mgstageToVideo(p mgstage.Product, knownTags map[string]bool) dmm.DmmVideo {
	v := dmm.DmmVideo{MakerNo: p.No}
	// no 照 DMM 的慣例存小寫（MySQL 存大寫）；MGStage 品番一定有 -，跟 DMM 內部番號不會撞
	v.No, v.Url, v.Thumb = strings.ToLower(p.No), p.URL, p.Thumb
	v.Title = strings.TrimSpace(mgstageTitleSuffix.ReplaceAllString(p.Title, ""))
	v.VodDate, v.PublishDate, v.Duration = p.VodDate, p.PublishDate, p.Duration
	// 空欄位寫成 []，跟 DMM 文件一致（前端不用另外判斷 null）
	v.Actresses, v.Makers, v.Labels = nonNil(p.Actresses), nonNil(p.Makers), nonNil(p.Labels)
	v.Series, v.Directors = nonNil(p.Series), nonNil(p.Directors)
	v.Source = avEntity.VideoSourceMGStage
	v.Tags = []string{}
	for _, g := range p.Genres {
		if knownTags[g] {
			v.Tags = append(v.Tags, g)
		} else {
			v.SourceTags = append(v.SourceTags, g)
		}
	}
	v.Images = make([]dmm.DmmVideoImage, len(p.Images))
	for i, img := range p.Images {
		v.Images[i] = dmm.DmmVideoImage{Thumb: img.Thumb, Preview: img.Preview}
	}
	return v
}

// mgstageKnownTags 這批作品的ジャンル裡，FANZA 用過的有哪些
func mgstageKnownTags(ctx context.Context, products []mgstage.Product) (map[string]bool, error) {
	seen := map[string]bool{}
	var genres []string
	for _, p := range products {
		for _, g := range p.Genres {
			if !seen[g] {
				seen[g] = true
				genres = append(genres, g)
			}
		}
	}
	if len(genres) == 0 {
		return map[string]bool{}, nil
	}
	return avRepo.NewVideoIndex().ExistingTerms(ctx, "tags", genres)
}

// mgstageDuplicate 站內已經有、要略過的一部（DMM 那筆的內部番號，dry-run 印出來對照用）
type mgstageDuplicate struct {
	No    string // MGStage 品番
	DMMNo string
}

// mgstageSplit 一頁 MGStage 清單的品番依站內現況分類
type mgstageSplit struct {
	Fresh    []string           // 站內沒有，或是 MGStage 自己之前寫過的（照樣覆寫更新）：只有這些要抓商品頁
	Dups     []mgstageDuplicate // DMM 已經有，P1 完全不動
	Unparsed []string           // 品番解析不了，無法判斷重複，一律略過避免重複建檔
	// Twins MGStage 先建檔、之後 DMM 也上架了的 vid：DMM 為準，MGStage 那份 ES 文件要刪掉，不然站內會有兩部
	Twins []int
}

// splitDMMDuplicates 用清單上的品番判斷站內是不是已經有（DMM 的文件，番號正規化後相同）。
// 在抓商品頁之前做：一天約 8 成是重複的，先分掉可以省下大部分請求（回補 5 年份差好幾十個小時）
func splitDMMDuplicates(ctx context.Context, nos []string) (out mgstageSplit, err error) {
	keys := make([]makerNoKey, len(nos))
	var makerNos, suffixes []string
	for i, no := range nos {
		k, ok := parseMakerNo(no)
		if !ok {
			out.Unparsed = append(out.Unparsed, no)
			continue
		}
		keys[i] = k
		// DMM 的 maker_no 多半不帶數字前綴，但素人系不一定，原樣也比一次
		makerNos = append(makerNos, k.String(), strings.ToUpper(no))
		suffixes = append(suffixes, k.dmmNoPatterns()...)
	}
	hits, err := avRepo.NewVideoIndex().FindByMakerNoCandidates(ctx, makerNos, suffixes)
	if err != nil {
		return out, err
	}
	// wildcard 只比結尾會多撈（例：*mium01410 也會撈到 smium01410），所以要再正規化比對一次
	owned, mgs := map[makerNoKey]string{}, map[makerNoKey]int{}
	for _, h := range hits {
		k, ok := videoMakerNoKey(h.MakerNo, h.No)
		switch {
		case !ok:
		case h.Source == avEntity.VideoSourceMGStage:
			mgs[k] = h.Vid
		default:
			owned[k] = h.No
		}
	}
	for i, no := range nos {
		if keys[i] == (makerNoKey{}) {
			continue
		}
		dmmNo, dup := owned[keys[i]]
		if !dup {
			out.Fresh = append(out.Fresh, no)
			continue
		}
		out.Dups = append(out.Dups, mgstageDuplicate{No: no, DMMNo: dmmNo})
		if vid, ok := mgs[keys[i]]; ok {
			out.Twins = append(out.Twins, vid)
		}
	}
	return out, nil
}
