package nekomaid

import (
	"errors"

	"faryne.dev/service/apprelease"
	"faryne.dev/service/output"

	"github.com/gofiber/fiber/v3"
)

// LatestAppRelease Android 版的最新正式版本
// @Summary Get the latest nekomaid Android release
// @Tags Nekomaid
// @Produce json
// @Success 200 {object} output.CommonOutput
// @Failure 404 {object} output.CommonOutput
// @Failure 503 {object} output.CommonOutput
// @Router /nekomaid/app/latest [get]
func LatestAppRelease(ctx fiber.Ctx) error {
	release, err := apprelease.Latest(ctx.Context(), apprelease.Nekomaid)
	if errors.Is(err, apprelease.ErrNotFound) {
		return output.NotFound(err)
	}
	if err != nil {
		return output.ExternalServiceError(err)
	}
	return output.Success(release)
}
