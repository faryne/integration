package nekomaid

import (
	"maps"
	"testing"
)

func TestParsePhotoSizes(t *testing.T) {
	got, err := parsePhotoSizes(`{"is_r18":"1","author_id":123,"photos":[
		{"url":"https://pcdn1.ha2.tw/pixiv/1/a.png","size":4299162},
		{"url":"http://cdn-pixiv.lolita.tw/b.jpg","size":"2048"},
		{"url":"https://pcdn1.ha2.tw/pixiv/1/c.png"},
		{"url":"https://pcdn1.ha2.tw/pixiv/1/d.png","size":null},
		{"url":"https://pcdn1.ha2.tw/pixiv/1/e.png","size":0},
		{"url":"","size":10}
	]}`)
	if err != nil {
		t.Fatal(err)
	}
	want := map[string]int64{"/pixiv/1/a.png": 4299162, "/b.jpg": 2048}
	if !maps.Equal(got, want) {
		t.Fatalf("got %v, want %v", got, want)
	}
	// ES 的網域跟 MySQL 不同也要對得上
	if got[photoPath("https://cdn-pixiv.maid.tw/b.jpg")] != 2048 {
		t.Fatal("size is not matched by path")
	}

	if _, err := parsePhotoSizes("not json"); err == nil {
		t.Fatal("invalid content must return an error")
	}
}
