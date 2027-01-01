package nekomaid

import (
	"errors"

	"faryne.dev/controller/helper"
	nekomaidEntity "faryne.dev/model/entity/nekomaid"
	nekomaidService "faryne.dev/service/nekomaid"
	"faryne.dev/service/output"
	"faryne.dev/service/rss"

	"github.com/gofiber/fiber/v3"
)

// Artwork returns one indexed artwork and related recommendations.
// @Summary Get a nekomaid artwork
// @Tags Nekomaid
// @Produce json
// @Param site path string true "Site"
// @Param authorId path string true "Author ID"
// @Param artworkId path string true "Artwork ID"
// @Param recommendation_size query int false "Number of related artworks (default 12, max 48)"
// @Param recommendation_rating query string false "Rating of related artworks: 2 = general, 3 = R18"
// @Success 200 {object} output.CommonOutput
// @Failure 404 {object} output.CommonOutput
// @Failure 500 {object} output.CommonOutput
// @Router /nekomaid/{site}/{authorId}/{artworkId} [get]
func Artwork(ctx fiber.Ctx) error {
	response, err := nekomaidService.GetArtworkDetail(
		ctx.Params("site"),
		ctx.Params("authorId"),
		ctx.Params("artworkId"),
		fiber.Query[int](ctx, "recommendation_size"),
		ctx.Query("recommendation_rating"),
	)
	if errors.Is(err, nekomaidService.ErrArtworkNotFound) {
		return output.NotFound(err)
	}
	if err != nil {
		return output.InternalServiceError(err)
	}
	return output.Success(response)
}

// Search searches indexed nekomaid artworks.
// @Summary Search nekomaid artworks
// @Tags Nekomaid
// @Produce json
// @Param site path string false "Site"
// @Param authorId path string false "Author ID"
// @Param artworkId path string false "Artwork ID"
// @Param q query string false "Keyword in title, tags or author name; every space-separated word must match"
// @Param tags query []string false "Tags that must all be present (exact, case-insensitive)" collectionFormat(multi)
// @Param exclude_tags query []string false "Tags that must not be present" collectionFormat(multi)
// @Param tag query string false "Single exact tag (legacy)"
// @Success 200 {object} output.CommonOutput
// @Failure 400 {object} output.CommonOutput
// @Failure 500 {object} output.CommonOutput
// @Router /nekomaid/{site}/{authorId}/{artworkId} [get]
func Search(ctx fiber.Ctx) error {
	response, err := nekomaidService.Search(ctx)
	if err != nil {
		return searchError(err)
	}
	return output.Success(response)
}

// SearchRSS searches indexed nekomaid artworks and renders RSS.
// @Summary Search nekomaid artworks as RSS
// @Tags Nekomaid
// @Produce xml
// @Param site path string false "Site"
// @Param authorId path string false "Author ID"
// @Param artworkId path string false "Artwork ID"
// @Success 200 {string} string
// @Failure 500 {object} output.CommonOutput
// @Router /nekomaid/search.rss/{site}/{authorId}/{artworkId} [get]
func SearchRSS(ctx fiber.Ctx) error {
	response, err := nekomaidService.SearchRSS(ctx)
	if err != nil {
		return searchError(err)
	}
	ctx.Set(fiber.HeaderContentType, rss.ContentType)
	return ctx.SendString(response)
}

// SuggestTags 搜尋標籤的 autocomplete
// @Summary Suggest nekomaid tags
// @Tags Nekomaid
// @Produce json
// @Param q query string true "Keyword (contains)"
// @Param rating query string false "2 = general, 3 = R18"
// @Success 200 {object} output.CommonOutput
// @Failure 500 {object} output.CommonOutput
// @Router /nekomaid/tags/suggest [get]
func SuggestTags(ctx fiber.Ctx) error {
	var req nekomaidEntity.TagSuggestRequest
	if err := helper.BindQuery(ctx, &req); err != nil {
		return err
	}
	options, err := nekomaidService.SuggestTags(ctx.Context(), req.Q, req.Rating)
	if err != nil {
		return output.ESError(err)
	}
	return output.Success(options)
}

// SuggestAuthors 搜尋畫師的 autocomplete
// @Summary Suggest nekomaid authors
// @Tags Nekomaid
// @Produce json
// @Param q query string true "Author name (contains)"
// @Success 200 {object} output.CommonOutput
// @Failure 400 {object} output.CommonOutput
// @Router /nekomaid/authors/suggest [get]
func SuggestAuthors(ctx fiber.Ctx) error {
	authors, err := nekomaidService.SuggestAuthors(ctx.Query("q"))
	if err != nil {
		return output.FromError(err)
	}
	return output.Success(authors)
}

// searchError 條件超過上限時回 400 並說明原因，其他是 ES 的錯誤
func searchError(err error) error {
	if errors.Is(err, nekomaidService.ErrSearchLimit) {
		return output.BadRequest(err)
	}
	return output.ESError(err)
}
