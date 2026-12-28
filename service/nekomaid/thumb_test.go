package nekomaid

import (
	"bytes"
	"image"
	"image/color"
	"testing"

	"github.com/disintegration/imaging"
)

func TestEncodeThumb480(t *testing.T) {
	cases := []struct {
		name         string
		w, h         int
		wantW, wantH int
	}{
		{"直式", 1000, 1500, 480, 720},
		{"橫式也是固定寬度", 1920, 1080, 480, 270},
		{"比 480 窄不放大", 300, 400, 300, 400},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			// 全透明的圖：轉成 JPEG 後應該是白底，不是黑底
			data, err := encodeThumb480(imaging.New(tc.w, tc.h, color.Transparent))
			if err != nil {
				t.Fatal(err)
			}
			img, format, err := image.Decode(bytes.NewReader(data))
			if err != nil {
				t.Fatal(err)
			}
			if size := img.Bounds().Size(); format != "jpeg" || size != image.Pt(tc.wantW, tc.wantH) {
				t.Fatalf("got %s %v", format, size)
			}
			if r, g, b, _ := img.At(10, 10).RGBA(); r>>8 < 250 || g>>8 < 250 || b>>8 < 250 {
				t.Fatalf("background = %d,%d,%d, want white", r>>8, g>>8, b>>8)
			}
		})
	}
}

func TestThumb480Key(t *testing.T) {
	cases := map[string]string{
		"thumb/pixiv/1/2_abc_thumb.jpg":  "thumb/pixiv/1/2_abc_thumb480.jpg",
		"thumb/pixiv/2/2_def_thumb.png":  "thumb/pixiv/2/2_def_thumb480.jpg",
		"thumb/89733662_23968_thumb.jpg": "thumb/89733662_23968_thumb480.jpg", // 舊作品沒有站台與畫師目錄
		"thumb/2_abc.jpg":                "thumb/2_abc_thumb480.jpg",
	}
	for in, want := range cases {
		if got := thumb480Key(in); got != want {
			t.Errorf("thumb480Key(%q) = %q, want %q", in, got, want)
		}
	}
}
