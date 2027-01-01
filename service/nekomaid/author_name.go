package nekomaid

import (
	"slices"
	"strings"

	"faryne.dev/model/entity/nekomaid"
	"faryne.dev/model/enum"
	nekomaidRepo "faryne.dev/repository/nekomaid"
	"faryne.dev/service/log"
	"go.uber.org/zap"
)

// fillAuthorNames 幫作品列表補上畫師名（ES 沒有存）。只是附加資訊，讀不到時照樣回傳作品
func fillAuthorNames(rows []nekomaid.ArtworkSearchClearRow) {
	if len(rows) == 0 {
		return
	}
	authors, err := nekomaidRepo.NewNekomaidRepository().ListAuthors(authorIdsBySite(rows))
	if err != nil {
		log.Logger().Warn("Load nekomaid author names failed", zap.Error(err))
		return
	}
	setAuthorNames(rows, authors)
}

// authorIdsBySite 列表裡每個來源站有哪些畫師，不重複
func authorIdsBySite(rows []nekomaid.ArtworkSearchClearRow) map[enum.NekomaidSite][]string {
	ids := map[enum.NekomaidSite][]string{}
	for _, row := range rows {
		site := enum.NekomaidSite(strings.ToLower(row.From))
		if !slices.Contains(ids[site], row.AuthorId) {
			ids[site] = append(ids[site], row.AuthorId)
		}
	}
	return ids
}

// setAuthorNames 不同來源站的畫師 ID 可能相同，所以來源站也要對上
func setAuthorNames(rows []nekomaid.ArtworkSearchClearRow, authors []nekomaid.ArtworkAuthor) {
	key := func(site, authorId string) string { return strings.ToLower(site) + "/" + authorId }
	names := make(map[string]string, len(authors))
	for _, author := range authors {
		names[key(string(author.Site), author.AuthorId)] = strings.TrimSpace(author.Nickname)
	}
	for i := range rows {
		rows[i].AuthorName = names[key(rows[i].From, rows[i].AuthorId)]
	}
}
