package nekomaid

import (
	"errors"

	"faryne.dev/controller/helper"
	nekomaidService "faryne.dev/service/nekomaid"
	nekomaidRetrieve "faryne.dev/service/nekomaid/retrieve"
	"github.com/gofiber/fiber/v3"
)

// Retrieve retrieves and stores an artwork.
// @Summary Retrieve nekomaid artwork
// @Tags Nekomaid
// @Produce json
// @Param site query string true "Site, for example pixiv, nico, tinami"
// @Param artwork_id query string true "Artwork ID"
// @Success 201 {object} map[string]string
// @Failure 400 {object} map[string]string
// @Failure 403 {object} map[string]string
// @Success 208 {object} map[string]string
// @Failure 429 {object} map[string]string
// @Failure 500 {object} map[string]string
// @Router /nekomaid/retrieve.json [get]
// @Router /nekomaid/retrieve.json [post]
func Retrieve(ctx fiber.Ctx) error {
	var siteStr, artworkId string
	if ctx.Method() == fiber.MethodPost {
		siteStr = ctx.FormValue("site")
		artworkId = ctx.FormValue("artwork_id")
	} else {
		siteStr = ctx.Query("site")
		artworkId = ctx.Query("artwork_id")
	}

	if siteStr == "" || artworkId == "" {
		return ctx.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "site and artwork_id are required",
		})
	}

	if !nekomaidRetrieve.AllowRequest(helper.ClientIP(ctx)) {
		return ctx.Status(fiber.StatusTooManyRequests).JSON(fiber.Map{
			"error": "抓圖次數太頻繁，請十分鐘後再試",
		})
	}

	result, err := nekomaidRetrieve.Artwork(ctx.Context(), siteStr, artworkId)
	if err != nil {
		// 208 仍保留 error 文字，userscript 靠它顯示訊息；App 用 url 帶使用者到已收錄的作品
		var existing nekomaidService.AlreadyRetrievedError
		if errors.As(err, &existing) {
			return ctx.Status(fiber.StatusAlreadyReported).JSON(fiber.Map{
				"error": err.Error(),
				"url":   existing.URL,
			})
		}
		status := fiber.StatusInternalServerError
		if errors.Is(err, nekomaidRetrieve.ErrArguments) || errors.Is(err, nekomaidRetrieve.ErrUnsupportedSite) {
			status = fiber.StatusBadRequest
		} else if errors.Is(err, nekomaidService.ErrRetrieveForbidden) {
			status = fiber.StatusForbidden
		}

		return ctx.Status(status).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	status := fiber.StatusCreated
	if result.Status == "queued" {
		status = fiber.StatusAccepted
	}
	return ctx.Status(status).JSON(fiber.Map{"url": result.URL})
}
