package nekomaid

import (
	"testing"

	"faryne.dev/model/entity/nekomaid"
	"faryne.dev/model/enum"
)

func TestNekomaidObjectKey(t *testing.T) {
	got := nekomaidObjectKey(enum.NekomaidSitePixiv, "82517969", "145304494_a803d.jpg")
	want := "pixiv/82517969/145304494_a803d.jpg"
	if got != want {
		t.Fatalf("object key = %q, want %q", got, want)
	}
}

func TestNekomaidThumbObjectKey(t *testing.T) {
	got := nekomaidThumbObjectKey(enum.NekomaidSitePixiv, "82517969", "145304494_a803d_thumb.jpg")
	want := "thumb/pixiv/82517969/145304494_a803d_thumb.jpg"
	if got != want {
		t.Fatalf("thumb object key = %q, want %q", got, want)
	}
}

func TestS3KeyFromURL(t *testing.T) {
	got := s3KeyFromURL("https://pcdn1.ha2.tw/thumb/pixiv/82517969/145304494_a803d_thumb.jpg")
	want := "thumb/pixiv/82517969/145304494_a803d_thumb.jpg"
	if got != want {
		t.Fatalf("s3 key from URL = %q, want %q", got, want)
	}
}

func TestCleanS3PathSegment(t *testing.T) {
	got := nekomaidObjectKey(enum.NekomaidSitePixiv, "/author/id/", "file/name.jpg")
	want := "pixiv/author_id/file_name.jpg"
	if got != want {
		t.Fatalf("cleaned object key = %q, want %q", got, want)
	}
}

// TINAMI 站內 ID 帶 ti 前綴，網址只放數字；其他站照原本的 ID
func TestArtworkPreviewURL(t *testing.T) {
	for _, c := range []struct {
		site       enum.NekomaidSite
		id, wantID string
	}{
		{enum.NekomaidSiteTinami, "ti1197932", "1197932"},
		{enum.NekomaidSiteTinami, "1197932", "1197932"},
		{enum.NekomaidSiteNico, "im123", "im123"},
		{enum.NekomaidSitePixiv, "456", "456"},
	} {
		want := Home + "/" + string(c.site) + "/8790/" + c.wantID
		if got := ArtworkPreviewURL(c.site, "8790", c.id); got != want {
			t.Fatalf("preview url = %q, want %q", got, want)
		}
		// 搜尋結果與 RSS 的連結也一樣，但作品 ID 本身不變
		row := f(nekomaid.ArtworkSearchResult{From: string(c.site), AuthorId: "8790", ArtworkId: c.id})
		if want := Home + "/nekomaid/" + string(c.site) + "/8790/" + c.wantID; row.NekomaidLink != want || row.ArtworkId != c.id {
			t.Fatalf("link = %q, artwork id = %q, want %q, %q", row.NekomaidLink, row.ArtworkId, want, c.id)
		}
	}
}
