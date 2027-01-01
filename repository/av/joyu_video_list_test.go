package av

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"faryne.dev/model/entity/opendata/av"
	"faryne.dev/repository"

	driver "github.com/go-sql-driver/mysql"
	"gorm.io/driver/mysql"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

// 這些測試要真的 MySQL 才看得出鎖有沒有用，平常略過。要跑的話給一台可以建立資料庫的 MySQL：
//
//	docker run -d -p 3357:3306 -e MYSQL_ROOT_PASSWORD=test mysql:5.7
//	JOYU_TEST_DSN='root:test@tcp(127.0.0.1:3357)/' go test ./repository/av -run JoyuVideoList
//
// 每個測試自己建一個新的資料庫、結束時刪掉，DSN 裡的資料庫名稱不會用到，既有的資料庫都不會動

const fkMigration = "20270101120000-add_joyu_video_list_items_fk.sql"

// testDSN 把 DSN 的資料庫換成 schema，其他連線設定不變
func testDSN(dsn, schema string) (string, error) {
	cfg, err := driver.ParseDSN(dsn)
	if err != nil {
		return "", err
	}
	cfg.DBName, cfg.ParseTime = schema, true
	return cfg.FormatDSN(), nil
}

func TestTestDSNIgnoresDatabase(t *testing.T) {
	for _, dsn := range []string{"u:my_test@tcp(db:3306)/production", "u:p@tcp(joyu_test:3306)/", "u:p@tcp(db:3306)/joyu_test"} {
		got, err := testDSN(dsn, "tmp_1")
		must(t, err)
		if cfg, err := driver.ParseDSN(got); err != nil || cfg.DBName != "tmp_1" {
			t.Fatalf("%s 連到 %s：%v", dsn, got, err)
		}
	}
}

func openTestDB(t *testing.T, dsn, schema string) *gorm.DB {
	t.Helper()
	dsn, err := testDSN(dsn, schema)
	must(t, err)
	db, err := gorm.Open(mysql.Open(dsn), &gorm.Config{TranslateError: true, Logger: logger.Discard})
	must(t, err)
	pool, err := db.DB()
	must(t, err)
	t.Cleanup(func() { _ = pool.Close() })
	return db
}

// listTestRepo 在全新的資料庫裡建資料表，不用全域的連線；沒有外鍵，確認光靠鎖就不會出錯
func listTestRepo(t *testing.T) *RepositoryJoyuVideoList {
	t.Helper()
	dsn := os.Getenv("JOYU_TEST_DSN")
	if dsn == "" {
		t.Skip("沒有設定 JOYU_TEST_DSN")
	}
	schema := fmt.Sprintf("joyu_list_test_%d", time.Now().UnixNano())
	server := openTestDB(t, dsn, "")
	// 沒有 IF NOT EXISTS：萬一撞名就失敗，只有自己建的才會刪
	must(t, server.Exec("CREATE DATABASE "+schema).Error)
	t.Cleanup(func() { must(t, server.Exec("DROP DATABASE "+schema).Error) })

	db := openTestDB(t, dsn, schema)
	var current string
	must(t, db.Raw("SELECT DATABASE()").Scan(&current).Error)
	if current != schema {
		t.Fatalf("連到 %s，不是測試用的資料庫", current)
	}
	must(t, db.Exec(`CREATE TABLE joyu_users (
		firebase_uid VARCHAR(128) NOT NULL PRIMARY KEY, nickname VARCHAR(32) NOT NULL DEFAULT '',
		is_deleted TINYINT(1) NOT NULL DEFAULT 0, deleted_at DATETIME NULL,
		created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`).Error)
	migrate(t, db, "20261231120000-create_joyu_video_lists.sql", true)
	return inTx(db)
}

// migrate 執行 migration 檔的 Up 或 Down
func migrate(t *testing.T, db *gorm.DB, file string, up bool) {
	t.Helper()
	raw, err := os.ReadFile(filepath.Join("../../migration", file))
	must(t, err)
	parts := strings.SplitN(string(raw), "-- +migrate Down", 2)
	body := parts[1]
	if up {
		body = parts[0]
	}
	var lines []string
	for line := range strings.Lines(body) {
		if !strings.HasPrefix(line, "--") {
			lines = append(lines, line)
		}
	}
	for sql := range strings.SplitSeq(strings.Join(lines, ""), ";") {
		if sql = strings.TrimSpace(sql); sql != "" {
			must(t, db.Exec(sql).Error)
		}
	}
}

func must(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}

func create(t *testing.T, r *RepositoryJoyuVideoList, uid, no string) int64 {
	t.Helper()
	id, ok, err := r.Create(uid, "片單", no, 50)
	if err != nil || !ok {
		t.Fatalf("建立片單：%v %v", ok, err)
	}
	return id
}

func count(t *testing.T, r *RepositoryJoyuVideoList, table, where string, args ...any) int64 {
	t.Helper()
	var n int64
	must(t, r.GetDB().Table(table).Where(where, args...).Count(&n).Error)
	return n
}

// whileHolding 先在一個 transaction 裡做 first、還沒 commit 時開始 second：
// second 必須等，commit 之後才做完。回傳 second 的錯誤
func whileHolding(t *testing.T, r *RepositoryJoyuVideoList, first func(tx *gorm.DB) error, second func() error) error {
	t.Helper()
	tx := r.GetDB().Begin()
	defer tx.Rollback()
	must(t, first(tx))
	done := make(chan error, 1)
	go func() { done <- second() }()
	select {
	case err := <-done:
		t.Fatalf("沒有等前一個做完：%v", err)
	case <-time.After(300 * time.Millisecond):
	}
	must(t, tx.Commit().Error)
	select {
	case err := <-done:
		return err
	case <-time.After(5 * time.Second):
		t.Fatal("一直等不到")
		return nil
	}
}

// inTx 讓 repository 的方法用指定的連線；給 transaction 的話，裡面的 transaction 會變成 savepoint
func inTx(tx *gorm.DB) *RepositoryJoyuVideoList {
	return &RepositoryJoyuVideoList{Repository: repository.NewRepository[av.JoyuVideoList](tx)}
}

func TestJoyuVideoListDeleteThenAdd(t *testing.T) {
	r := listTestRepo(t)
	for name, remove := range map[string]func(r *RepositoryJoyuVideoList, id int64) error{
		"刪片單": func(r *RepositoryJoyuVideoList, id int64) error { return r.Remove("a", id) },
		"刪帳號": func(r *RepositoryJoyuVideoList, _ int64) error { return r.DeleteByUID("a") },
	} {
		t.Run(name, func(t *testing.T) {
			id, other := create(t, r, "a", "x1"), create(t, r, "b", "x1")
			err := whileHolding(t, r,
				func(tx *gorm.DB) error { return remove(inTx(tx), id) },
				func() error { _, err := r.AddItem("a", id, "x2", 10); return err })
			if !errors.Is(err, gorm.ErrRecordNotFound) {
				t.Fatalf("片單已經刪掉，應該找不到：%v", err)
			}
			if n := count(t, r, "joyu_video_list_items", "list_id = ?", id); n != 0 {
				t.Fatalf("留下 %d 筆孤兒", n)
			}
			if n := count(t, r, "joyu_video_list_items", "list_id = ?", other); n != 1 {
				t.Fatalf("別人的片單被動到：%d", n)
			}
		})
	}
}

func TestJoyuVideoListAddThenDelete(t *testing.T) {
	r := listTestRepo(t)
	id := create(t, r, "a", "")
	must(t, whileHolding(t, r,
		func(tx *gorm.DB) error { _, err := inTx(tx).AddItem("a", id, "x1", 10); return err },
		func() error { return r.Remove("a", id) }))
	if n := count(t, r, "joyu_video_list_items", "1 = 1"); n != 0 {
		t.Fatalf("留下 %d 筆孤兒", n)
	}
}

func TestJoyuVideoListLimits(t *testing.T) {
	r := listTestRepo(t)
	id := create(t, r, "a", "x1")

	// 只剩一個名額，兩個同時要
	var ok bool
	must(t, whileHolding(t, r,
		func(tx *gorm.DB) error { _, err := inTx(tx).AddItem("a", id, "x2", 2); return err },
		func() (err error) { ok, err = r.AddItem("a", id, "x3", 2); return err }))
	if n := count(t, r, "joyu_video_list_items", "list_id = ?", id); ok || n != 2 {
		t.Fatalf("超過每個片單的上限：%v %d", ok, n)
	}
	must(t, whileHolding(t, r,
		func(tx *gorm.DB) error { _, _, err := inTx(tx).Create("a", "片單", "", 2); return err },
		func() (err error) { _, ok, err = r.Create("a", "片單", "", 2); return err }))
	if n := count(t, r, "joyu_video_lists", "firebase_uid = 'a'"); ok || n != 2 {
		t.Fatalf("超過每人的上限：%v %d", ok, n)
	}

	// 滿了之後重送已經在裡面的仍然成功，加入時間不變
	before, err := r.Items(id, 0, 10)
	must(t, err)
	ok, err = r.AddItem("a", id, "x1", 2)
	after, itemsErr := r.Items(id, 0, 10)
	must(t, itemsErr)
	if !ok || err != nil || fmt.Sprint(before) != fmt.Sprint(after) {
		t.Fatalf("重送既有影片：%v %v", ok, err)
	}
	// 別人的片單不能放
	if _, err := r.AddItem("b", id, "x1", 2); !errors.Is(err, gorm.ErrRecordNotFound) {
		t.Fatalf("別人的片單：%v", err)
	}
}

// 合併帳號時另一邊正在建立：合併後的總數算得到，超過上限的既有片單全部保留
func TestJoyuVideoListMerge(t *testing.T) {
	r := listTestRepo(t)
	for range 2 {
		create(t, r, "anon", "x1")
		create(t, r, "a", "x1")
	}
	create(t, r, "b", "x1")
	ok := true
	must(t, whileHolding(t, r,
		func(tx *gorm.DB) error { return inTx(tx).MoveAll("anon", "a") },
		func() (err error) { _, ok, err = r.Create("a", "片單", "", 3); return err }))
	if n := count(t, r, "joyu_video_lists", "firebase_uid = 'a'"); ok || n != 4 {
		t.Fatalf("合併後：%v %d", ok, n)
	}
	if n := count(t, r, "joyu_video_lists", "firebase_uid = 'b'"); n != 1 {
		t.Fatalf("別的帳號被動到：%d", n)
	}
	if n := count(t, r, "joyu_video_list_items", "1 = 1"); n != 5 {
		t.Fatalf("內容少了：%d", n)
	}
}

// 刪除帳號（先標記、再刪片單，見 service 的 DeleteJoyuAccountData）時，另一台裝置正在建立片單
func TestJoyuVideoListCreateWhileDeletingAccount(t *testing.T) {
	r := listTestRepo(t)
	users := func(db *gorm.DB) *RepositoryJoyuUser {
		return &RepositoryJoyuUser{Repository: repository.NewRepository[av.JoyuUser](db)}
	}
	newList := func() error { _, _, err := r.Create("a", "片單", "x1", 50); return err }

	// 建立的先拿到鎖：標記要等它，之後刪片單會一起刪掉
	must(t, whileHolding(t, r,
		func(tx *gorm.DB) error { _, _, err := inTx(tx).Create("a", "片單", "x1", 50); return err },
		func() error { return users(r.GetDB()).MarkDeleted("a") }))
	// 刪片單的先拿到鎖：等著建立的要被拒絕。整個刪除重來一次也一樣
	for range 2 {
		must(t, users(r.GetDB()).MarkDeleted("a"))
		err := whileHolding(t, r, func(tx *gorm.DB) error { return inTx(tx).DeleteByUID("a") }, newList)
		if !errors.Is(err, ErrJoyuAccountDeleted) {
			t.Fatalf("已刪除的帳號還能建立：%v", err)
		}
	}
	if lists, items := count(t, r, "joyu_video_lists", "1 = 1"), count(t, r, "joyu_video_list_items", "1 = 1"); lists != 0 || items != 0 {
		t.Fatalf("留下 %d 個片單、%d 筆內容", lists, items)
	}
}

// 搬走之後，舊帳號還在路上的請求不能再建立，也不能改到已經換主人的片單
func TestJoyuVideoListWritesAfterMerge(t *testing.T) {
	r := listTestRepo(t)
	id := create(t, r, "anon", "x1")
	merge := func(tx *gorm.DB) error { return inTx(tx).MoveAll("anon", "a") }
	err := whileHolding(t, r, merge, func() error { return r.Rename("anon", id, "改名") })
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		t.Fatalf("改到別人的片單：%v", err)
	}
	// 合併重送一次也可以
	err = whileHolding(t, r, merge, func() error { _, _, err := r.Create("anon", "片單", "", 50); return err })
	if !errors.Is(err, ErrJoyuAccountDeleted) {
		t.Fatalf("搬走的帳號還能建立：%v", err)
	}
	if n := count(t, r, "joyu_video_lists", "firebase_uid = 'a' AND name = '片單'"); n != 1 {
		t.Fatalf("片單沒有原樣搬過去：%d", n)
	}

	// 目標已經刪除就不搬，資料留在原本的帳號
	create(t, r, "anon2", "")
	must(t, markJoyuAccountDeleted(r.GetDB(), "a"))
	if err := r.MoveAll("anon2", "a"); !errors.Is(err, ErrJoyuAccountDeleted) {
		t.Fatalf("搬到已刪除的帳號：%v", err)
	}
	if n := count(t, r, "joyu_video_lists", "firebase_uid = 'anon2'"); n != 1 {
		t.Fatalf("片單不見了：%d", n)
	}
}

// 已經有孤兒的資料庫也加得上外鍵；退回時孤兒回到原本的樣子
func TestJoyuVideoListForeignKeyMigration(t *testing.T) {
	r := listTestRepo(t)
	id := create(t, r, "a", "x1")
	must(t, r.GetDB().Create(&av.JoyuVideoListItem{ListID: id + 100, VideoNo: "lost", CreatedAt: time.Now()}).Error)

	migrate(t, r.GetDB(), fkMigration, true)
	if kept, moved := count(t, r, "joyu_video_list_items", "1 = 1"), count(t, r, "joyu_video_list_items_orphans", "1 = 1"); kept != 1 || moved != 1 {
		t.Fatalf("留下 %d 筆、備份 %d 筆", kept, moved)
	}
	if err := r.GetDB().Create(&av.JoyuVideoListItem{ListID: id + 100, VideoNo: "x2", CreatedAt: time.Now()}).Error; !errors.Is(err, gorm.ErrForeignKeyViolated) {
		t.Fatalf("外鍵沒有擋下：%v", err)
	}
	if ok, err := r.AddItem("a", id, "x2", 10); !ok || err != nil {
		t.Fatalf("有外鍵時放片：%v %v", ok, err)
	}
	must(t, r.Remove("a", id))

	migrate(t, r.GetDB(), fkMigration, false)
	if n := count(t, r, "joyu_video_list_items", "video_no = 'lost'"); n != 1 {
		t.Fatalf("退回後孤兒沒有回來：%d", n)
	}
}
