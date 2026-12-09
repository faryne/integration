package storyteller

import (
	"faryne.dev/middleware/authsession"
	"faryne.dev/service/output"
	"faryne.dev/service/storyteller"
	"github.com/gofiber/fiber/v3"
)

// LibraryWorks 是讀者工作台書架的「作品」分頁：追蹤中與讀過的作品，一部一列。
func LibraryWorks(ctx fiber.Ctx) error {
	rows, err := storyteller.NewService().LibraryWorks(authsession.Session(ctx).UserId)
	if err != nil {
		return output.FromError(err)
	}
	return output.Success(rows)
}

// LibraryAuthors 是讀者工作台書架的「作者」分頁：追蹤中的作者與各自最新一則貼文。
func LibraryAuthors(ctx fiber.Ctx) error {
	rows, err := storyteller.NewService().LibraryAuthors(authsession.Session(ctx).UserId)
	if err != nil {
		return output.FromError(err)
	}
	return output.Success(rows)
}

// LibraryBookmarks 是讀者工作台的書籤總覽：帳號所有書籤，依作品分組。
func LibraryBookmarks(ctx fiber.Ctx) error {
	rows, err := storyteller.NewService().LibraryBookmarks(authsession.Session(ctx).UserId)
	if err != nil {
		return output.FromError(err)
	}
	return output.Success(rows)
}
