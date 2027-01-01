package nekomaid

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"image/color"
	"image/png"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"

	"faryne.dev/model/entity/nekomaid"
	"github.com/disintegration/imaging"
)

func TestParseThumb480Source(t *testing.T) {
	cases := []struct {
		name, raw string
		want      thumb480Source
		wantErr   bool
	}{
		{"舊作品：http、舊網域、其他欄位型別不同", `{"is_r18":"1","author_id":123,"thumb":"http://cdn-pixiv.lolita.tw/thumb/1_abc_thumb.png","photos":[{"width":"800","url":"http://cdn-pixiv.lolita.tw/1_abc.png"}]}`,
			thumb480Source{ThumbKey: "thumb/1_abc_thumb.png", PhotoKey: "1_abc.png"}, false},
		{"動圖有 zip", `{"thumb":"https://pcdn1.ha2.tw/thumb/pixiv/2/2_d_thumb.png","photos":[{"filename":"ugoira/pixiv/2/2_d.webm","url":"https://pcdn1.ha2.tw/ugoira/pixiv/2/2_d.webm","original":"https://pcdn1.ha2.tw/ugoira/pixiv/2/2_d.zip"}]}`,
			thumb480Source{ThumbKey: "thumb/pixiv/2/2_d_thumb.png", PhotoKey: "ugoira/pixiv/2/2_d.webm", ZipKey: "ugoira/pixiv/2/2_d.zip"}, false},
		{"沒有縮圖時用原圖路徑", `{"photos":[{"url":"https://pcdn1.ha2.tw/3_a.jpg"}]}`,
			thumb480Source{ThumbKey: "thumb/3_a.jpg", PhotoKey: "3_a.jpg"}, false},
		{"沒有圖", `{"photos":[]}`, thumb480Source{}, true},
		{"外站圖", `{"photos":[{"url":"https://example.com/a.jpg"}]}`, thumb480Source{}, true},
		{"壞掉的 JSON", `{"photos":`, thumb480Source{}, true},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got, err := parseThumb480Source(tc.raw)
			if (err != nil) != tc.wantErr || (!tc.wantErr && got != tc.want) {
				t.Fatalf("got %+v, %v", got, err)
			}
		})
	}
}

func TestAddThumb480KeepsOtherFields(t *testing.T) {
	got, err := addThumb480(`{"title":"\u7d75 & <b>","legacy":{"n":12345678901234567890},"tags":["絵"]}`, "https://cdn/a_thumb480.jpg")
	if err != nil {
		t.Fatal(err)
	}
	for _, r := range got {
		if r > 127 {
			t.Fatalf("content has non-ASCII: %s", got)
		}
	}
	if !strings.Contains(got, `12345678901234567890`) {
		t.Fatalf("legacy number changed: %s", got)
	}
	var content struct {
		Title    string   `json:"title"`
		Tags     []string `json:"tags"`
		Thumb480 string   `json:"thumb_480"`
	}
	if err := json.Unmarshal([]byte(got), &content); err != nil {
		t.Fatal(err)
	}
	if content.Title != "絵 & <b>" || content.Tags[0] != "絵" || content.Thumb480 != "https://cdn/a_thumb480.jpg" {
		t.Fatalf("content = %+v", content)
	}
}

func TestFirstZipFrame(t *testing.T) {
	var b bytes.Buffer
	w := zip.NewWriter(&b)
	// 刻意把第二格放前面，並混入非圖片檔
	for _, f := range []struct {
		name  string
		width int
	}{{"000001.png", 20}, {"000000.png", 10}} {
		fw, _ := w.Create(f.name)
		_ = png.Encode(fw, imaging.New(f.width, 5, color.White))
	}
	_, _ = w.Create("000.json")
	_ = w.Close()
	img, err := firstZipFrame(b.Bytes())
	if err != nil || img.Bounds().Dx() != 10 {
		t.Fatalf("img = %v, err = %v", img, err)
	}
}

func TestFirstVideoFrame(t *testing.T) {
	if _, err := exec.LookPath("ffmpeg"); err != nil {
		t.Skip("ffmpeg is not installed")
	}
	path := filepath.Join(t.TempDir(), "a.webm")
	if out, err := exec.Command("ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", "color=red:s=64x48:d=0.2", "-c:v", "libvpx", path).CombinedOutput(); err != nil {
		t.Fatalf("%v: %s", err, out)
	}
	data, _ := os.ReadFile(path)
	img, err := firstVideoFrame(context.Background(), data)
	if err != nil || img.Bounds().Dx() != 64 || img.Bounds().Dy() != 48 {
		t.Fatalf("img = %v, err = %v", img, err)
	}
}

func TestThumb480Skipper(t *testing.T) {
	skip := artworkKeySkipper(
		[]nekomaid.ArtworkKey{{Site: "pixiv", AuthorId: "1"}, {Site: "pixiv", AuthorId: "2", ArtworkId: "20"}},
		[]nekomaid.ArtworkKey{{Site: "nico", AuthorId: "3", ArtworkId: "30"}},
	)
	cases := map[nekomaid.ArtworkKey]bool{
		{Site: "pixiv", AuthorId: "1", ArtworkId: "10"}: true, // 整個畫師被禁
		{Site: "pixiv", AuthorId: "2", ArtworkId: "20"}: true, // 單一作品被禁
		{Site: "pixiv", AuthorId: "2", ArtworkId: "21"}: false,
		{Site: "nico", AuthorId: "3", ArtworkId: "30"}:  true, // 失敗太多次
		{Site: "nico", AuthorId: "1", ArtworkId: "10"}:  false,
	}
	for key, want := range cases {
		if got := skip(key); got != want {
			t.Errorf("skip(%+v) = %v, want %v", key, got, want)
		}
	}
}

func TestRunThumb480Batch(t *testing.T) {
	keys := make([]nekomaid.ArtworkKey, 100)
	saved := 0
	addFailure := func(nekomaid.ArtworkKey, string) error { saved++; return nil }

	// 偶爾有壞圖：記下來，整批照樣做完
	var n atomic.Int32
	done, failed, err := runThumb480Batch(context.Background(), keys, func(context.Context, nekomaid.ArtworkKey) error {
		if n.Add(1)%10 == 0 {
			return errThumb480Source{errors.New("missing")}
		}
		return nil
	}, addFailure)
	if err != nil || done != 90 || failed != 10 || saved != 10 {
		t.Fatalf("done=%d failed=%d saved=%d err=%v", done, failed, saved, err)
	}

	// 連續失敗：停下來
	_, failed, err = runThumb480Batch(context.Background(), keys, func(context.Context, nekomaid.ArtworkKey) error {
		return errThumb480Source{errors.New("denied")}
	}, addFailure)
	if err == nil || failed != thumb480MaxConsecutiveFailures {
		t.Fatalf("failed=%d err=%v", failed, err)
	}

	// 不是原圖的問題：立刻停，不記在作品頭上
	saved = 0
	_, failed, err = runThumb480Batch(context.Background(), keys, func(context.Context, nekomaid.ArtworkKey) error {
		return errors.New("es down")
	}, addFailure)
	if err == nil || failed != 0 || saved != 0 {
		t.Fatalf("failed=%d saved=%d err=%v", failed, saved, err)
	}
}
