package av

import (
	"errors"
	"strconv"
	"strings"
	"unicode/utf8"

	avEntity "faryne.dev/model/entity/opendata/av"
	avRepo "faryne.dev/repository/av"
)

// joyu.fyi 自己建的片單：建立、改名、刪除、放片、挑前排。讀取（含內建的想看、看過）在 joyu_shelf.go

const (
	// joyuListLimit 每人最多建幾個片單（片單頁一次列出全部，每個都要帶前三部）
	joyuListLimit = 50
	// joyuListItemLimit 每個片單最多幾部
	joyuListItemLimit = 1000
	// joyuListNameMax 名稱最多幾個字，跟資料表欄位一致
	joyuListNameMax = 30
)

var (
	ErrListName      = errors.New("片單名稱要 1～30 個字")
	ErrListLimit     = errors.New("片單數量已達上限（50 個）")
	ErrListItemLimit = errors.New("這個片單已經放滿了（1000 部）")
	ErrListPinLimit  = errors.New("前排已經有三部了，先拿掉一部")
)

func normalizeListName(name string) (string, error) {
	name = strings.TrimSpace(name)
	if n := utf8.RuneCountInString(name); n == 0 || n > joyuListNameMax {
		return "", ErrListName
	}
	return name, nil
}

// CreateJoyuList 建立片單並回傳 ID；no 有值就順便放進去
func CreateJoyuList(uid string, req avEntity.JoyuVideoListRequest) (string, error) {
	name, err := normalizeListName(req.Name)
	if err != nil {
		return "", err
	}
	no := normalizeVideoNo(req.No)
	if no == "" && req.No != "" {
		return "", ErrMarkInvalid
	}
	repo := avRepo.NewJoyuVideoList()
	lists, err := repo.ListByUID(uid)
	if err != nil {
		return "", err
	}
	if len(lists) >= joyuListLimit {
		return "", ErrListLimit
	}
	id, err := repo.Create(uid, name, no)
	return strconv.FormatInt(id, 10), err
}

func RenameJoyuList(uid string, id int64, name string) error {
	name, err := normalizeListName(name)
	if err != nil {
		return err
	}
	repo := avRepo.NewJoyuVideoList()
	if _, err := repo.FindOwned(uid, id); err != nil {
		return err
	}
	return repo.Rename(id, name)
}

func DeleteJoyuList(uid string, id int64) error {
	repo := avRepo.NewJoyuVideoList()
	if _, err := repo.FindOwned(uid, id); err != nil {
		return err
	}
	return repo.Remove(id)
}

// JoyuListsOf 這部片在自己建的哪些片單裡（影片頁「放進片單」用）
func JoyuListsOf(uid, no string) ([]string, error) {
	if no = normalizeVideoNo(no); no == "" {
		return nil, ErrMarkInvalid
	}
	ids, err := avRepo.NewJoyuVideoList().ListIDsOf(uid, no)
	out := make([]string, 0, len(ids))
	for _, id := range ids {
		out = append(out, strconv.FormatInt(id, 10))
	}
	return out, err
}

// ownedListItem 改片單內容前的共同檢查：番號格式、片單是自己的
func ownedListItem(uid string, id int64, no string) (*avRepo.RepositoryJoyuVideoList, string, error) {
	if no = normalizeVideoNo(no); no == "" {
		return nil, "", ErrMarkInvalid
	}
	repo := avRepo.NewJoyuVideoList()
	_, err := repo.FindOwned(uid, id)
	return repo, no, err
}

func AddJoyuListItem(uid string, id int64, no string) error {
	repo, no, err := ownedListItem(uid, id, no)
	if err != nil {
		return err
	}
	counts, err := repo.CountItems([]int64{id})
	if err != nil {
		return err
	}
	if counts[id] >= joyuListItemLimit {
		return ErrListItemLimit
	}
	return repo.AddItem(id, no)
}

func RemoveJoyuListItem(uid string, id int64, no string) error {
	repo, no, err := ownedListItem(uid, id, no)
	if err != nil {
		return err
	}
	return repo.RemoveItem(id, no)
}

// PinJoyuListItem 放到前排（最多 joyuShelfFront 部）或拿下來
func PinJoyuListItem(uid string, id int64, no string, pinned bool) error {
	repo, no, err := ownedListItem(uid, id, no)
	if err != nil {
		return err
	}
	if !pinned {
		return repo.Unpin(id, no)
	}
	ok, err := repo.Pin(id, no, joyuShelfFront)
	if err == nil && !ok {
		return ErrListPinLimit
	}
	return err
}
