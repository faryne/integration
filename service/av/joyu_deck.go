package av

import (
	"context"
	"math/rand/v2"
	"slices"
	"strings"
	"time"

	"faryne.dev/model/entity"
	avEntity "faryne.dev/model/entity/opendata/av"
	avRepo "faryne.dev/repository/av"

	"golang.org/x/sync/errgroup"
)

// 找配菜發牌：讀片單、追蹤與行為紀錄 → 算口味 → 查候選片 → 排出一輪。
// 計算在 joyu_taste.go、joyu_deck_pick.go，數字在 joyu_deck_config.go

// DealJoyuDeck 發一輪牌；還沒有任何資料的人會拿到隨機的片
func DealJoyuDeck(ctx context.Context, uid string) ([]avEntity.JoyuDeckCard, error) {
	marks, err := avRepo.NewJoyuVideoMark().ListByUID(uid)
	if err != nil {
		return nil, err
	}
	signals, err := avRepo.NewJoyuVideoSignal().ListByUID(uid, deckSignalLimit)
	if err != nil {
		return nil, err
	}
	follows, err := avRepo.NewJoyuFollow().ListByUID(uid)
	if err != nil {
		return nil, err
	}

	now := time.Now()
	random, err := deckSearch(ctx, recentDeckQuery(now, deckRandomVideos))
	if err != nil {
		return nil, err
	}
	profile, err := loadTaste(ctx, videoPoints(marks, signals), random, now)
	if err != nil {
		return nil, err
	}
	sources, err := deckSources(follows, profile, now)
	if err != nil {
		return nil, err
	}
	liked, err := searchDeckSources(ctx, sources)
	if err != nil {
		return nil, err
	}
	rng := rand.New(rand.NewPCG(rand.Uint64(), rand.Uint64()))
	return pickDeck(liked, asCandidates(random, ""), deckExcluded(marks, signals, now), profile, rng), nil
}

// deckExcluded 不能出現的番號：片單裡的，以及最近跳過的
func deckExcluded(marks []avEntity.JoyuVideoMark, signals []avEntity.JoyuVideoSignal, now time.Time) map[string]bool {
	out := make(map[string]bool, len(marks))
	for _, m := range marks {
		out[m.VideoNo] = true
	}
	since := now.AddDate(0, 0, -deckSkipDays)
	for _, s := range signals {
		if s.Action == avEntity.VideoSignalSkip && timeOf(s.UpdatedAt).After(since) {
			out[s.VideoNo] = true
		}
	}
	return out
}

// loadTaste 查回有分數的影片，混進對照組算出口味
func loadTaste(ctx context.Context, points []videoPoint, background []avEntity.RawVideo, now time.Time) (tasteProfile, error) {
	if len(points) == 0 {
		return tasteProfile{}, nil
	}
	byNo := make(map[string]videoPoint, len(points))
	nos := make([]string, 0, len(points))
	for _, p := range points {
		byNo[p.no], nos = p, append(nos, p.no)
	}
	page, err := avRepo.NewVideoIndex().FindByNos(ctx, nos, 1, false)
	if err != nil {
		return tasteProfile{}, err
	}
	samples := make([]tasteSample, 0, len(page.Hits)+len(background))
	for _, h := range page.Hits {
		p := byNo[strings.ToLower(h.Source.No)]
		samples = append(samples, tasteSample{video: h.Source, points: p.points, weight: decayWeight(p.at, now)})
	}
	for _, v := range background {
		if _, scored := byNo[strings.ToLower(v.No)]; !scored && deckPlayable(v) {
			samples = append(samples, tasteSample{video: v, weight: 1})
		}
	}
	return buildTaste(samples), nil
}

// deckSource 一組候選片的查詢；follow 是對應的追蹤名稱
type deckSource struct {
	query  avEntity.VideoIndexQuery
	follow string
}

func recentDeckQuery(now time.Time, size int) avEntity.VideoIndexQuery {
	start := entity.OnlyDateFormat(now.In(jst).AddDate(0, 0, -deckRecentDays))
	return avEntity.VideoIndexQuery{VideoQueryRequest: avEntity.VideoQueryRequest{StartDate: &start, Shuffle: true}, Size: size}
}

// deckSources 隨機抽幾筆追蹤、口味最高的女優（不限年份），以及喜歡的標籤（只看近期）
func deckSources(follows []avEntity.JoyuFollow, profile tasteProfile, now time.Time) ([]deckSource, error) {
	var out []deckSource
	followedNames := map[string]bool{}
	if len(follows) > 0 {
		actresses, profiles, err := followActresses(follows)
		if err != nil {
			return nil, err
		}
		for _, row := range actresses {
			followedNames[row.Name] = true
		}
		for _, i := range rand.Perm(len(follows)) {
			if len(out) == deckFollowPick {
				break
			}
			item, req, ok := followItem(follows[i], actresses, profiles)
			if !ok {
				continue
			}
			req.Shuffle = true
			q, err := videoIndexQuery(req)
			if err != nil {
				return nil, err
			}
			q.Size = deckFollowVideos
			out = append(out, deckSource{query: q, follow: item.Label})
		}
	}
	for _, a := range profile.top(tasteActress, deckActressPick, func(l tasteLabel) bool { return followedNames[l.name] }) {
		filter := avEntity.VideoActressFilter{Name: a.name}
		if a.actressID != "" {
			filter.OwnIDs = []string{a.actressID}
		}
		out = append(out, deckSource{query: avEntity.VideoIndexQuery{
			VideoQueryRequest: avEntity.VideoQueryRequest{Shuffle: true},
			Actresses:         []avEntity.VideoActressFilter{filter},
			Size:              deckActressVideos,
		}})
	}
	if tags := profile.top(tasteTag, deckTagPick, nil); len(tags) > 0 {
		q := recentDeckQuery(now, deckTagVideos)
		for _, t := range tags {
			q.AnyTag = append(q.AnyTag, t.name)
		}
		out = append(out, deckSource{query: q})
	}
	return out, nil
}

func searchDeckSources(ctx context.Context, sources []deckSource) ([]deckCandidate, error) {
	results := make([][]deckCandidate, len(sources))
	g, ctx := errgroup.WithContext(ctx)
	g.SetLimit(deckSearchParallel)
	for i, s := range sources {
		g.Go(func() error {
			videos, err := deckSearch(ctx, s.query)
			results[i] = asCandidates(videos, s.follow)
			return err
		})
	}
	err := g.Wait()
	return slices.Concat(results...), err
}

func deckSearch(ctx context.Context, q avEntity.VideoIndexQuery) ([]avEntity.RawVideo, error) {
	page, err := avRepo.NewVideoIndex().Search(ctx, q)
	if err != nil {
		return nil, err
	}
	out := make([]avEntity.RawVideo, 0, len(page.Hits))
	for _, h := range page.Hits {
		out = append(out, h.Source)
	}
	return out, nil
}

func asCandidates(videos []avEntity.RawVideo, follow string) []deckCandidate {
	out := make([]deckCandidate, 0, len(videos))
	for _, v := range videos {
		out = append(out, deckCandidate{video: v, follow: follow})
	}
	return out
}
