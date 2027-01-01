package nekomaid

import (
	"errors"
	"strings"

	"faryne.dev/model/entity/nekomaid"
	"faryne.dev/model/enum"
	"faryne.dev/repository"
	"faryne.dev/service/client"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type NekomaidRepository struct {
	*repository.Repository[nekomaid.ArtworkMain]
}

func NewNekomaidRepository() *NekomaidRepository {
	db := client.GetDB(enum.DBNekomaid)
	return &NekomaidRepository{
		Repository: repository.NewRepository[nekomaid.ArtworkMain](db),
	}
}

func (r *NekomaidRepository) CheckExists(site enum.NekomaidSite, authorId, artworkId string) (bool, error) {
	var count int64 = 0
	err := r.GetDB().Model(&nekomaid.ArtworkMain{}).
		Where("site = ? AND author_id = ? AND artwork_id = ?", site, authorId, artworkId).
		Count(&count).Error
	return count > 0, err
}

func (r *NekomaidRepository) UpdateAuthorNickname(site enum.NekomaidSite, authorId, nickname string) error {
	author := nekomaid.ArtworkAuthor{
		Site:     site,
		AuthorId: authorId,
		Nickname: nickname,
	}
	return r.GetDB().Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "site"}, {Name: "author_id"}},
		DoUpdates: clause.Assignments(map[string]any{"nickname": nickname}),
	}).Create(&author).Error
}

func (r *NekomaidRepository) GetAuthor(site enum.NekomaidSite, authorId string) (*nekomaid.ArtworkAuthor, error) {
	var author nekomaid.ArtworkAuthor
	err := r.GetDB().Where("site = ? AND author_id = ?", site, authorId).First(&author).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	return &author, err
}

// ListAuthors 一次查多位畫師；ids 是來源站對應的畫師 ID，查不到的不會出現在結果裡
func (r *NekomaidRepository) ListAuthors(ids map[enum.NekomaidSite][]string) ([]nekomaid.ArtworkAuthor, error) {
	var authors []nekomaid.ArtworkAuthor
	if len(ids) == 0 {
		return authors, nil
	}
	query := r.GetDB().Model(&nekomaid.ArtworkAuthor{})
	for site, authorIds := range ids {
		query = query.Or("site = ? AND author_id IN ?", site, authorIds)
	}
	return authors, query.Find(&authors).Error
}

// AuthorNameQuery 用名字找畫師的條件；Sites、AuthorId 空的就不限
type AuthorNameQuery struct {
	Keyword  string
	Sites    []string
	AuthorId string
	Limit    int
}

// FindAuthorsByName 名字包含關鍵字的畫師，名字短的（最接近的）在前；整位禁抓的不列
func (r *NekomaidRepository) FindAuthorsByName(input AuthorNameQuery) ([]nekomaid.ArtworkAuthor, error) {
	query := r.GetDB().
		Where("nickname LIKE ?", "%"+likeEscaper.Replace(input.Keyword)+"%").
		Where(`NOT EXISTS (SELECT 1 FROM artwork_forbidden f WHERE f.is_deleted = 0
			AND f.site = artwork_authors.site AND f.author_id = artwork_authors.author_id AND f.artwork_id = '')`)
	if len(input.Sites) > 0 {
		query = query.Where("site IN ?", input.Sites)
	}
	if input.AuthorId != "" {
		query = query.Where("author_id = ?", input.AuthorId)
	}
	authors := make([]nekomaid.ArtworkAuthor, 0)
	err := query.Order("CHAR_LENGTH(nickname), author_id").Limit(input.Limit).Find(&authors).Error
	return authors, err
}

// likeEscaper 關鍵字裡的 % _ \ 當成一般字元，不是 LIKE 的萬用字元
var likeEscaper = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)

func (r *NekomaidRepository) SaveArtwork(artwork *nekomaid.ArtworkMain) error {
	return r.GetDB().Create(artwork).Error
}

func (r *NekomaidRepository) GetArtwork(site enum.NekomaidSite, authorId, artworkId string) (*nekomaid.ArtworkMain, error) {
	var artwork nekomaid.ArtworkMain
	err := r.GetDB().Where("site = ? AND author_id = ? AND artwork_id = ?", site, authorId, artworkId).First(&artwork).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	return &artwork, err
}
