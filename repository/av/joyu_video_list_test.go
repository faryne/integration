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
	"faryne.dev/model/enum"
	"faryne.dev/repository"
	"faryne.dev/service/client"

	"gorm.io/gorm"
)

// 這些測試要真的 MySQL 才看得出鎖有沒有用，平常略過。要跑的話給一個可以清空的測試資料庫：
//
//	docker run -d -p 3357:3306 -e MYSQL_ROOT_PASSWORD=test -e MYSQL_DATABASE=joyu_test mysql:5.7
//	JOYU_TEST_DSN='root:test@tcp(127.0.0.1:3357)/joyu_test?parseTime=true' go test ./repository/av -run JoyuVideoList

const fkMigration = "20270101120000-add_joyu_video_list_items_fk.sql"

// listTestRepo 每個測試都從空的資料表開始；沒有外鍵，確認光靠鎖就不會出錯
func listTestRepo(t *testing.T) *RepositoryJoyuVideoList {
	t.Helper()
	dsn := os.Getenv("JOYU_TEST_DSN")
	if dsn == "" {
		t.Skip("沒有設定 JOYU_TEST_DSN")
	}
	if !strings.Contains(dsn, "_test") {
		t.Fatal("JOYU_TEST_DSN 的資料庫名稱要有 _test，測試會清空資料表")
	}
	if client.GetDB(enum.DBWalolita) == nil {
		if err := client.InitMySql(enum.DBWalolita, dsn); err != nil {
			t.Fatal(err)
		}
	}
	r := NewJoyuVideoList()
	for _, table := range []string{"joyu_video_list_items_orphans", "joyu_video_list_items", "joyu_video_lists", "joyu_users"} {
		must(t, r.GetDB().Exec("DROP TABLE IF EXISTS "+table).Error)
	}
	must(t, r.GetDB().Exec(`CREATE TABLE joyu_users (
		firebase_uid VARCHAR(128) NOT NULL PRIMARY KEY, nickname VARCHAR(32) NOT NULL DEFAULT '',
		is_deleted TINYINT(1) NOT NULL DEFAULT 0, deleted_at DATETIME NULL,
		created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`).Error)
	migrate(t, r.GetDB(), "20261231120000-create_joyu_video_lists.sql", true)
	return r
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

// inTx 讓 repository 的方法在指定的 transaction 裡跑（裡面的 transaction 會變成 savepoint）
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
