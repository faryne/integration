package joyu

import (
	"errors"
	"net/http"
	"strconv"

	"faryne.dev/controller/helper"
	"faryne.dev/middleware/joyuauth"
	avEntity "faryne.dev/model/entity/opendata/av"
	"faryne.dev/service/av"
	"faryne.dev/service/output"

	"github.com/gofiber/fiber/v3"
)

// joyu.fyi 片單頁：內建的想看、看過，加上自己建的片單

func listError(err error) error {
	for _, known := range []error{av.ErrListName, av.ErrListLimit, av.ErrListItemLimit, av.ErrListPinLimit} {
		if errors.Is(err, known) {
			return output.New(http.StatusBadRequest, "", nil, err.Error())
		}
	}
	return markError(err)
}

// listID 自己建的片單 ID；want、watched 不能改名、刪除或直接放片，格式不對的一律當作找不到
func listID(ctx fiber.Ctx) int64 {
	id, _ := strconv.ParseInt(ctx.Params("id"), 10, 64)
	return id
}

// done 只回成功或失敗的 API 共用
func done(err error) error {
	if err != nil {
		return listError(err)
	}
	return output.Success(nil)
}

// Shelves 全部片單的總數與前三部
// @Summary List joyu shelves (want, watched and custom lists)
// @Tags Joyu
// @Produce json
// @Security BearerAuth
// @Success 200 {object} output.CommonOutput
// @Router /joyu/me/lists [get]
func Shelves(ctx fiber.Ctx) error {
	rows, err := av.JoyuShelves(ctx.Context(), joyuauth.Token(ctx).UID)
	if err != nil {
		return listError(err)
	}
	return output.Success(rows)
}

// ShelfVideos 展開片單時的一批（24 部）
// @Summary Videos in a shelf
// @Tags Joyu
// @Produce json
// @Security BearerAuth
// @Param id path string true "want, watched or list id"
// @Param offset query int false "Offset"
// @Success 200 {object} output.CommonOutput
// @Router /joyu/me/lists/{id}/videos [get]
func ShelfVideos(ctx fiber.Ctx) error {
	offset, _ := strconv.Atoi(ctx.Query("offset"))
	page, err := av.JoyuShelfVideos(ctx.Context(), joyuauth.Token(ctx).UID, ctx.Params("id"), offset)
	if err != nil {
		return listError(err)
	}
	return output.Success(page)
}

// ListsOfVideo 這部片在自己建的哪些片單裡
// @Summary Custom lists containing a video
// @Tags Joyu
// @Produce json
// @Security BearerAuth
// @Param no path string true "DMM content id"
// @Success 200 {object} output.CommonOutput
// @Router /joyu/me/videos/{no}/lists [get]
func ListsOfVideo(ctx fiber.Ctx) error {
	ids, err := av.JoyuListsOf(joyuauth.Token(ctx).UID, ctx.Params("no"))
	if err != nil {
		return listError(err)
	}
	return output.Success(ids)
}

// CreateList 建立片單，回傳 ID
// @Summary Create a list
// @Tags Joyu
// @Accept json
// @Produce json
// @Security BearerAuth
// @Param body body avEntity.JoyuVideoListRequest true "List"
// @Success 200 {object} output.CommonOutput
// @Router /joyu/me/lists [post]
func CreateList(ctx fiber.Ctx) error {
	var req avEntity.JoyuVideoListRequest
	if err := helper.BindJSON(ctx, &req); err != nil {
		return err
	}
	id, err := av.CreateJoyuList(joyuauth.Token(ctx).UID, req)
	if err != nil {
		return listError(err)
	}
	return output.Success(id)
}

// RenameList 改名
// @Summary Rename a list
// @Tags Joyu
// @Accept json
// @Produce json
// @Security BearerAuth
// @Param id path int true "List id"
// @Param body body avEntity.JoyuVideoListRequest true "List"
// @Success 200 {object} output.CommonOutput
// @Router /joyu/me/lists/{id} [put]
func RenameList(ctx fiber.Ctx) error {
	var req avEntity.JoyuVideoListRequest
	if err := helper.BindJSON(ctx, &req); err != nil {
		return err
	}
	return done(av.RenameJoyuList(joyuauth.Token(ctx).UID, listID(ctx), req.Name))
}

// DeleteList 刪除片單（影片的想看、看過不受影響）
// @Summary Delete a list
// @Tags Joyu
// @Produce json
// @Security BearerAuth
// @Param id path int true "List id"
// @Success 200 {object} output.CommonOutput
// @Router /joyu/me/lists/{id} [delete]
func DeleteList(ctx fiber.Ctx) error {
	return done(av.DeleteJoyuList(joyuauth.Token(ctx).UID, listID(ctx)))
}

// AddListVideo 放進片單
// @Summary Add a video to a list
// @Tags Joyu
// @Produce json
// @Security BearerAuth
// @Param id path int true "List id"
// @Param no path string true "DMM content id"
// @Success 200 {object} output.CommonOutput
// @Router /joyu/me/lists/{id}/videos/{no} [put]
func AddListVideo(ctx fiber.Ctx) error {
	return done(av.AddJoyuListItem(joyuauth.Token(ctx).UID, listID(ctx), ctx.Params("no")))
}

// RemoveListVideo 從片單拿出來
// @Summary Remove a video from a list
// @Tags Joyu
// @Produce json
// @Security BearerAuth
// @Param id path int true "List id"
// @Param no path string true "DMM content id"
// @Success 200 {object} output.CommonOutput
// @Router /joyu/me/lists/{id}/videos/{no} [delete]
func RemoveListVideo(ctx fiber.Ctx) error {
	return done(av.RemoveJoyuListItem(joyuauth.Token(ctx).UID, listID(ctx), ctx.Params("no")))
}

// PinListVideo 放到前排（最多三部）或拿下來
// @Summary Pin a video to the front of a list
// @Tags Joyu
// @Accept json
// @Produce json
// @Security BearerAuth
// @Param id path int true "List id"
// @Param no path string true "DMM content id"
// @Param body body avEntity.JoyuVideoListPinRequest true "Pin"
// @Success 200 {object} output.CommonOutput
// @Router /joyu/me/lists/{id}/videos/{no}/pin [put]
func PinListVideo(ctx fiber.Ctx) error {
	var req avEntity.JoyuVideoListPinRequest
	if err := helper.BindJSON(ctx, &req); err != nil {
		return err
	}
	return done(av.PinJoyuListItem(joyuauth.Token(ctx).UID, listID(ctx), ctx.Params("no"), req.Pinned))
}
