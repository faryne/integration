package joyu

import (
	"faryne.dev/middleware/joyuauth"
	"faryne.dev/service/av"
	"faryne.dev/service/output"

	"github.com/gofiber/fiber/v3"
)

// Deck 找配菜的一輪牌：照片單、追蹤與行為紀錄挑片，附推薦理由
// @Summary Deal a personalized deck
// @Tags Joyu
// @Produce json
// @Security BearerAuth
// @Success 200 {object} output.CommonOutput
// @Router /joyu/me/deck [get]
func Deck(ctx fiber.Ctx) error {
	cards, err := av.DealJoyuDeck(ctx.Context(), joyuauth.Token(ctx).UID)
	if err != nil {
		return output.FromError(err)
	}
	return output.Success(cards)
}
