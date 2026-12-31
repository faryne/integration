package av

import (
	"cmp"
	"math"
	"slices"
	"strings"
	"time"

	avEntity "faryne.dev/model/entity/opendata/av"
)

// 口味計算：把每部片的分數分攤到女優、標籤、系列、發售商。都是純函式，數字在 joyu_deck_config.go

type tasteKind int

const (
	tasteActress tasteKind = iota
	tasteTag
	tasteSeries
	tasteMaker
)

var tasteWeights = map[tasteKind]float64{
	tasteActress: weightActress, tasteTag: weightTag, tasteSeries: weightSeries, tasteMaker: weightMaker,
}

// tasteTerm 影片上的一個項目；女優有 DMM ID 就用 ID 當 key，同名才分得開
type tasteTerm struct {
	kind tasteKind
	key  string
}

// tasteLabel 顯示與查詢用的資料
type tasteLabel struct {
	name      string
	actressID string
}

// videoPoint 一部片的分數；at 是最近一次有動作的時間
type videoPoint struct {
	no     string
	points float64
	at     time.Time
}

// tasteSample 算口味的一筆樣本
type tasteSample struct {
	video  avEntity.RawVideo
	points float64
	weight float64
}

type tasteProfile struct {
	scores map[tasteTerm]float64
	labels map[tasteTerm]tasteLabel
}

func timeOf(t *time.Time) time.Time {
	if t == nil {
		return time.Time{}
	}
	return *t
}

func markPoints(m avEntity.JoyuVideoMark) float64 {
	if m.Status == avEntity.VideoMarkWant {
		return pointsWant
	}
	if p, ok := pointsByRating[m.Rating]; ok {
		return p
	}
	return pointsWatched
}

// videoPoints 片單與行為紀錄換算成每部片一個分數，最近的在前，最多 tasteVideoLimit 部
func videoPoints(marks []avEntity.JoyuVideoMark, signals []avEntity.JoyuVideoSignal) []videoPoint {
	byNo := map[string]videoPoint{}
	for _, m := range marks {
		byNo[m.VideoNo] = videoPoint{no: m.VideoNo, points: markPoints(m), at: timeOf(m.UpdatedAt)}
	}
	for _, sp := range signalPoints {
		for _, s := range signals {
			if _, taken := byNo[s.VideoNo]; !taken && s.Action == sp.action {
				byNo[s.VideoNo] = videoPoint{no: s.VideoNo, points: sp.points, at: timeOf(s.UpdatedAt)}
			}
		}
	}
	out := make([]videoPoint, 0, len(byNo))
	for _, p := range byNo {
		out = append(out, p)
	}
	slices.SortFunc(out, func(a, b videoPoint) int {
		return cmp.Or(b.at.Compare(a.at), strings.Compare(a.no, b.no))
	})
	return out[:min(len(out), tasteVideoLimit)]
}

// decayWeight 越久以前的影響越小
func decayWeight(at, now time.Time) float64 {
	days := max(now.Sub(at).Hours()/24, 0)
	return math.Pow(0.5, days/tasteHalfLifeDays)
}

// videoTerms 影片上會拿來算口味的項目（不重複）
func videoTerms(v avEntity.RawVideo) map[tasteTerm]tasteLabel {
	out := map[tasteTerm]tasteLabel{}
	add := func(kind tasteKind, values []string) {
		for _, name := range distinctValues(values) {
			// 有些規格也會寫在系列裡
			if !formatTags[name] {
				out[tasteTerm{kind, name}] = tasteLabel{name: name}
			}
		}
	}
	if len(v.Actresses) <= tasteMaxCast {
		for i, name := range v.Actresses {
			if name = strings.TrimSpace(name); name == "" {
				continue
			}
			label := tasteLabel{name: name}
			key := name
			if len(v.ActressIDs) == len(v.Actresses) && v.ActressIDs[i] != "" {
				label.actressID = v.ActressIDs[i]
				key = "id:" + label.actressID
			}
			out[tasteTerm{tasteActress, key}] = label
		}
	}
	add(tasteTag, v.Tags)
	add(tasteMaker, v.Makers)
	series := make([]string, 0, len(v.Series))
	for _, s := range v.Series {
		if name, ok := s.(string); ok {
			series = append(series, name)
		}
	}
	add(tasteSeries, series)
	return out
}

// buildTaste 樣本要混進一批隨機影片（0 分）當對照組：常見的項目在兩邊都多，會自己抵銷。
// 只在對照組出現過、或只被扣過分的項目不會變成「喜歡」
func buildTaste(samples []tasteSample) tasteProfile {
	profile := tasteProfile{scores: map[tasteTerm]float64{}, labels: map[tasteTerm]tasteLabel{}}
	var sum, total float64
	for _, s := range samples {
		sum += s.points * s.weight
		total += s.weight
	}
	if total == 0 {
		return profile
	}
	mean := sum / total
	weights := map[tasteTerm]float64{}
	liked := map[tasteTerm]bool{}
	for _, s := range samples {
		for term, label := range videoTerms(s.video) {
			profile.scores[term] += (s.points - mean) * s.weight
			weights[term] += s.weight
			profile.labels[term] = label
			liked[term] = liked[term] || s.points > 0
		}
	}
	for term, score := range profile.scores {
		score /= weights[term] + tasteSmoothing
		if score > 0 && !liked[term] {
			score = 0
		}
		profile.scores[term] = score
	}
	return profile
}

// top 某一種項目裡口味最高的幾個（只含喜歡的）
func (p tasteProfile) top(kind tasteKind, n int, skip func(tasteLabel) bool) []tasteLabel {
	var terms []tasteTerm
	for term, score := range p.scores {
		if term.kind == kind && score > 0 && (skip == nil || !skip(p.labels[term])) {
			terms = append(terms, term)
		}
	}
	slices.SortFunc(terms, func(a, b tasteTerm) int {
		return cmp.Or(cmp.Compare(p.scores[b], p.scores[a]), strings.Compare(a.key, b.key))
	})
	out := make([]tasteLabel, 0, n)
	for _, term := range terms[:min(len(terms), n)] {
		out = append(out, p.labels[term])
	}
	return out
}

// score 影片得分，以及最主要的理由；除以項目數的平方根，標籤多的片才不會佔便宜。
// bonus 是額外加分（來自追蹤）
func (p tasteProfile) score(v avEntity.RawVideo, bonus float64) (float64, string) {
	terms := videoTerms(v)
	sum := bonus
	var best float64
	var bestTerm tasteTerm
	for term := range terms {
		part := p.scores[term] * tasteWeights[term.kind]
		sum += part
		if part > best || (part == best && part > 0 && term.key < bestTerm.key) {
			best, bestTerm = part, term
		}
	}
	if len(terms) == 0 {
		return sum, ""
	}
	return sum / math.Sqrt(float64(len(terms))), terms[bestTerm].name
}
