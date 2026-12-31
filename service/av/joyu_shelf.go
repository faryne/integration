package av

import (
	"cmp"
	"context"
	"slices"
	"strconv"
	"strings"

	avEntity "faryne.dev/model/entity/opendata/av"
	avRepo "faryne.dev/repository/av"
)

// joyu.fyi 片單頁：內建的想看、看過，加上自己建的片單。
// 一開始每個片單只給總數與前三部，展開才一批一批給

const (
	// joyuShelfFront 每個片單先露出封面的幾部
	joyuShelfFront = 3
	// joyuShelfPageSize 展開時一批幾部
	joyuShelfPageSize = 24
)

// JoyuShelves 全部片單的總數與前三部；影片資料合起來只查一次索引
func JoyuShelves(ctx context.Context, uid string) ([]avEntity.JoyuShelf, error) {
	shelves := make([]avEntity.JoyuShelf, 0, 2)
	for _, builtin := range []struct{ status, name string }{{avEntity.VideoMarkWant, "想看"}, {avEntity.VideoMarkWatched, "看過"}} {
		nos, err := markShelfNos(ctx, uid, builtin.status)
		if err != nil {
			return nil, err
		}
		shelves = append(shelves, avEntity.JoyuShelf{
			ID: builtin.status, Name: builtin.name, Total: len(nos), Items: noItems(window(nos, 0, joyuShelfFront)),
		})
	}

	repo := avRepo.NewJoyuVideoList()
	lists, err := repo.ListByUID(uid)
	if err != nil {
		return nil, err
	}
	ids := make([]int64, 0, len(lists))
	for _, l := range lists {
		ids = append(ids, l.ID)
	}
	counts, err := repo.CountItems(ids)
	if err != nil {
		return nil, err
	}
	first, err := repo.FirstItems(ids, joyuShelfFront)
	if err != nil {
		return nil, err
	}
	slices.SortFunc(first, compareListItems)
	byList := map[int64][]avEntity.JoyuVideoListItem{}
	for _, item := range first {
		byList[item.ListID] = append(byList[item.ListID], item)
	}
	for _, l := range lists {
		shelves = append(shelves, avEntity.JoyuShelf{
			ID: strconv.FormatInt(l.ID, 10), Name: l.Name, Total: counts[l.ID], Items: listItems(byList[l.ID]),
		})
	}

	groups := make([][]avEntity.JoyuShelfItem, 0, len(shelves))
	for _, s := range shelves {
		groups = append(groups, s.Items)
	}
	return shelves, fillVideos(ctx, groups...)
}

// JoyuShelfVideos 一個片單從 offset 開始的一批；id 是 want、watched 或自己建的片單 ID
func JoyuShelfVideos(ctx context.Context, uid, id string, offset int) (avEntity.JoyuShelfPage, error) {
	offset = max(offset, 0)
	var page avEntity.JoyuShelfPage
	if id == avEntity.VideoMarkWant || id == avEntity.VideoMarkWatched {
		nos, err := markShelfNos(ctx, uid, id)
		if err != nil {
			return page, err
		}
		page.Total, page.Items = len(nos), noItems(window(nos, offset, joyuShelfPageSize))
		return page, fillVideos(ctx, page.Items)
	}

	listID, err := strconv.ParseInt(id, 10, 64)
	if err != nil {
		return page, ErrMarkInvalid
	}
	repo := avRepo.NewJoyuVideoList()
	if _, err := repo.FindOwned(uid, listID); err != nil {
		return page, err
	}
	counts, err := repo.CountItems([]int64{listID})
	if err != nil {
		return page, err
	}
	items, err := repo.Items(listID, offset, joyuShelfPageSize)
	if err != nil {
		return page, err
	}
	page.Total, page.Items = counts[listID], listItems(items)
	return page, fillVideos(ctx, page.Items)
}

// markShelfNos 內建片單的番號，照片單頁的順序
func markShelfNos(ctx context.Context, uid, status string) ([]string, error) {
	marks, err := avRepo.NewJoyuVideoMark().AllByUID(uid, status, "")
	if err != nil {
		return nil, err
	}
	var upcoming map[string]bool
	if status == avEntity.VideoMarkWant && len(marks) > 0 {
		nos := make([]string, 0, len(marks))
		for _, m := range marks {
			nos = append(nos, m.VideoNo)
		}
		if upcoming, err = avRepo.NewVideoIndex().UpcomingNos(ctx, nos); err != nil {
			return nil, err
		}
	}
	return orderMarks(marks, upcoming), nil
}

// orderMarks 想看：可以看的在前、等配信的在後；看過：評分高的在前。同一組裡新加入的在前
func orderMarks(marks []avEntity.JoyuVideoMark, upcoming map[string]bool) []string {
	waiting := func(m avEntity.JoyuVideoMark) int {
		if upcoming[m.VideoNo] {
			return 1
		}
		return 0
	}
	slices.SortFunc(marks, func(a, b avEntity.JoyuVideoMark) int {
		return cmp.Or(
			cmp.Compare(waiting(a), waiting(b)),
			cmp.Compare(b.Rating, a.Rating),
			b.CreatedAt.Compare(*a.CreatedAt),
			cmp.Compare(a.VideoNo, b.VideoNo),
		)
	})
	nos := make([]string, 0, len(marks))
	for _, m := range marks {
		nos = append(nos, m.VideoNo)
	}
	return nos
}

// compareListItems 跟 repository 的 listItemOrder 同一套順序
func compareListItems(a, b avEntity.JoyuVideoListItem) int {
	switch {
	case a.PinnedAt != nil && b.PinnedAt != nil:
		if c := a.PinnedAt.Compare(*b.PinnedAt); c != 0 {
			return c
		}
	case a.PinnedAt != nil:
		return -1
	case b.PinnedAt != nil:
		return 1
	}
	return cmp.Or(b.CreatedAt.Compare(a.CreatedAt), cmp.Compare(a.VideoNo, b.VideoNo))
}

// window 從 offset 開始最多 size 個，超出範圍就是空的
func window(nos []string, offset, size int) []string {
	offset = min(offset, len(nos))
	return nos[offset:min(offset+size, len(nos))]
}

func noItems(nos []string) []avEntity.JoyuShelfItem {
	out := make([]avEntity.JoyuShelfItem, 0, len(nos))
	for _, no := range nos {
		out = append(out, avEntity.JoyuShelfItem{No: no})
	}
	return out
}

func listItems(items []avEntity.JoyuVideoListItem) []avEntity.JoyuShelfItem {
	out := make([]avEntity.JoyuShelfItem, 0, len(items))
	for _, i := range items {
		out = append(out, avEntity.JoyuShelfItem{No: i.VideoNo, Pinned: i.PinnedAt != nil})
	}
	return out
}

// fillVideos 補上影片資料（直接改傳進來的 slice）；索引裡找不到的留 nil
func fillVideos(ctx context.Context, groups ...[]avEntity.JoyuShelfItem) error {
	nos := []string{}
	for _, items := range groups {
		for _, i := range items {
			nos = append(nos, i.No)
		}
	}
	slices.Sort(nos)
	r, err := avRepo.NewVideoIndex().FindByNos(ctx, slices.Compact(nos), 1, false)
	if err != nil {
		return err
	}
	videos := make(map[string]*avEntity.CleanVideo, len(r.Hits))
	for _, h := range r.Hits {
		v := fVideo(h.Source)
		videos[strings.ToLower(v.No)] = &v
	}
	for _, items := range groups {
		for i := range items {
			items[i].Video = videos[items[i].No]
		}
	}
	return nil
}
