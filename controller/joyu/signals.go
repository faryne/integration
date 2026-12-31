package joyu

import (
	"errors"
	"net/http"

	"faryne.dev/controller/helper"
	"faryne.dev/middleware/joyuauth"
	avEntity "faryne.dev/model/entity/opendata/av"
	"faryne.dev/service/av"
	"faryne.dev/service/output"

	"github.com/gofiber/fiber/v3"
)

// joyu 行為紀錄（跳過、點開、播放）的個人 API

func signalError(err error) error {
	if errors.Is(err, av.ErrSignalInvalid) {
		return output.New(http.StatusBadRequest, "", nil, err.Error())
	}
	return output.FromError(err)
}

// AddSignals 整批記錄行為
// @Summary Record joyu video signals
// @Tags Joyu
// @Accept json
// @Produce json
// @Security BearerAuth
// @Param body body avEntity.JoyuVideoSignalRequest true "Up to 50 signals (skip, open or play)"
// @Success 200 {object} output.CommonOutput
// @Router /joyu/me/signals [post]
func AddSignals(ctx fiber.Ctx) error {
	var req avEntity.JoyuVideoSignalRequest
	if err := helper.BindJSON(ctx, &req); err != nil {
		return err
	}
	if err := av.AddJoyuSignals(joyuauth.Token(ctx).UID, req); err != nil {
		return signalError(err)
	}
	return output.Success(nil)
}

// RemoveSkip 復原跳過
// @Summary Undo a skipped video
// @Tags Joyu
// @Produce json
// @Security BearerAuth
// @Param no path string true "DMM content id"
// @Success 200 {object} output.CommonOutput
// @Router /joyu/me/signals/{no}/skip [delete]
func RemoveSkip(ctx fiber.Ctx) error {
	if err := av.RemoveJoyuSkip(joyuauth.Token(ctx).UID, ctx.Params("no")); err != nil {
		return signalError(err)
	}
	return output.Success(nil)
}

// ClearSignals 清除全部行為紀錄（片單與追蹤不動）
// @Summary Clear joyu video signals
// @Tags Joyu
// @Produce json
// @Security BearerAuth
// @Success 200 {object} output.CommonOutput
// @Router /joyu/me/signals [delete]
func ClearSignals(ctx fiber.Ctx) error {
	if err := av.ClearJoyuSignals(joyuauth.Token(ctx).UID); err != nil {
		return signalError(err)
	}
	return output.Success(nil)
}
