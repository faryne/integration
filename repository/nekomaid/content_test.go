package nekomaid

import (
	"database/sql"
	"os"
	"strings"
	"testing"

	"faryne.dev/model/entity/nekomaid"
	"faryne.dev/repository"
	"github.com/stretchr/testify/require"
	"gorm.io/driver/mysql"
	"gorm.io/gorm"
)

// newContentTestRepository 需要真的 MySQL：NEKOMAID_TEST_DSN 指向可以隨意刪改的空資料庫（不要用正式站的），沒設就跳過
func newContentTestRepository(t *testing.T, engine, contentType string) *Thumb480Repository {
	dsn := os.Getenv("NEKOMAID_TEST_DSN")
	if dsn == "" {
		t.Skip("NEKOMAID_TEST_DSN is not set")
	}
	db, err := gorm.Open(mysql.Open(dsn), &gorm.Config{})
	require.NoError(t, err)
	// 已經有 artwork_main 的資料庫直接失敗，避免誤刪正式資料
	require.False(t, db.Migrator().HasTable("artwork_main"), "測試資料庫已有 artwork_main")
	require.NoError(t, db.Exec(`CREATE TABLE artwork_main (site VARCHAR(10), author_id VARCHAR(15), artwork_id VARCHAR(20),
		is_r18 TINYINT, full_content `+contentType+`, created_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP) ENGINE=`+engine).Error)
	t.Cleanup(func() { db.Exec("DROP TABLE artwork_main") })
	require.NoError(t, db.Exec(`INSERT INTO artwork_main VALUES ('pixiv', '1', '2', -1, '{"is_r18":0,"legacy":"x"}', '2020-01-02 03:04:05')`).Error)
	return &Thumb480Repository{Repository: repository.NewRepository[nekomaid.ArtworkThumb480Failure](db)}
}

func replaceOnce(from, to string) func(string) (string, error) {
	return func(raw string) (string, error) { return strings.Replace(raw, from, to, 1), nil }
}

// 縮圖補做與分級修正交錯時，兩邊寫的欄位都要留下來，列表順序（created_on）不變
func TestUpdateContentKeepsConcurrentChanges(t *testing.T) {
	key := nekomaid.ArtworkKey{Site: "pixiv", AuthorId: "1", ArtworkId: "2"}
	addThumb := replaceOnce(`{`, `{"thumb_480":"t",`)
	markR18 := replaceOnce(`"is_r18":0`, `"is_r18":1`)
	type update func(nekomaid.ArtworkKey, func(string) (string, error)) error

	for _, engine := range []string{"InnoDB", "MyISAM"} {
		for name, order := range map[string]func(*Thumb480Repository) (outer, inner update, outerChange, innerChange func(string) (string, error)){
			"縮圖先讀、分級先寫": func(r *Thumb480Repository) (update, update, func(string) (string, error), func(string) (string, error)) {
				return r.UpdateContent, r.UpdateContentAsR18, addThumb, markR18
			},
			"分級先讀、縮圖先寫": func(r *Thumb480Repository) (update, update, func(string) (string, error), func(string) (string, error)) {
				return r.UpdateContentAsR18, r.UpdateContent, markR18, addThumb
			},
		} {
			t.Run(engine+"/"+name, func(t *testing.T) {
				r := newContentTestRepository(t, engine, "LONGTEXT")
				outer, inner, outerChange, innerChange := order(r)
				calls := 0
				require.NoError(t, outer(key, func(raw string) (string, error) {
					calls++
					if calls == 1 { // 讀取之後、寫入之前，另一個作業完成寫入
						require.NoError(t, inner(key, innerChange))
					}
					return outerChange(raw)
				}))
				require.Equal(t, 2, calls)

				var isR18 int
				var content, createdOn string
				require.NoError(t, r.artwork(key).Select("is_r18, full_content, DATE_FORMAT(created_on, '%Y-%m-%d %H:%i:%s')").Row().Scan(&isR18, &content, &createdOn))
				require.Equal(t, 1, isR18)
				require.JSONEq(t, `{"thumb_480":"t","is_r18":1,"legacy":"x"}`, content)
				require.Equal(t, "2020-01-02 03:04:05", createdOn)

				// 部分失敗後重跑：內容已經是目標值，不能當成衝突
				require.NoError(t, r.UpdateContentAsR18(key, markR18))
			})
		}
	}
}

func TestUpdateContentConflictAndMissing(t *testing.T) {
	r := newContentTestRepository(t, "InnoDB", "JSON")
	key := nekomaid.ArtworkKey{Site: "pixiv", AuthorId: "1", ArtworkId: "2"}
	n := 0
	err := r.UpdateContent(key, func(raw string) (string, error) {
		n++
		require.NoError(t, r.artwork(key).UpdateColumn("full_content", `{"n":`+strings.Repeat("1", n)+`}`).Error)
		return `{"mine":1}`, nil
	})
	require.ErrorIs(t, err, ErrContentConflict)
	require.Equal(t, contentUpdateAttempts, n)

	key.ArtworkId = "404"
	require.ErrorIs(t, r.UpdateContent(key, replaceOnce("a", "b")), sql.ErrNoRows)
}
