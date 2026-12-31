package joyu

import (
	"faryne.dev/service/apprelease"
	"faryne.dev/service/output"

	"github.com/gofiber/fiber/v3"
)

// AppReleases Android 版的所有正式版本，由新到舊；還沒發佈過時是空陣列
// @Summary List joyu Android releases
// @Tags Joyu
// @Produce json
// @Success 200 {object} output.CommonOutput
// @Failure 503 {object} output.CommonOutput
// @Router /joyu/app/releases [get]
func AppReleases(ctx fiber.Ctx) error {
	releases, err := apprelease.List(ctx.Context(), apprelease.Joyu)
	if err != nil {
		return output.ExternalServiceError(err)
	}
	return output.Success(releases)
}
