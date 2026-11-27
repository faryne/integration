package mgstage

import (
	"net/url"
	"os"
	"slices"
	"testing"
)

// testdata/product_abf-012.html 是 2026-11-27 存下的真實商品頁，MGStage 改版時更新這份再跑測試
func TestParseProduct(t *testing.T) {
	body, err := os.ReadFile("testdata/product_abf-012.html")
	if err != nil {
		t.Fatal(err)
	}
	p, err := parseProduct(body)
	if err != nil {
		t.Fatal(err)
	}
	const img = "https://image.mgstage.com/images/prestige/abf/012/"
	checks := map[string][2]any{
		"no":           {p.No, "ABF-012"},
		"vod_date":     {p.VodDate, "2023/07/27"},
		"publish_date": {p.PublishDate, "2023/08/04"},
		"duration":     {p.Duration, 150},
		"thumb":        {p.Thumb, img + "pf_e_abf-012.jpg"},
		"package":      {p.Package, img + "pb_e_abf-012.jpg"},
		"images":       {len(p.Images), 10},
		"image0":       {p.Images[0], Image{Thumb: img + "cap_t1_0_abf-012.jpg", Preview: img + "cap_e_0_abf-012.jpg"}},
	}
	for name, c := range checks {
		if c[0] != c[1] {
			t.Errorf("%s = %v, want %v", name, c[0], c[1])
		}
	}
	lists := map[string][2][]string{
		"actresses": {p.Actresses, {"七嶋舞"}},
		"makers":    {p.Makers, {"プレステージ"}},
		"labels":    {p.Labels, {"ABSOLUTELY FANTASIA"}},
		"series":    {p.Series, {"帰省した童貞の僕を痴女ってくる 小悪魔いとこ"}},
	}
	for name, c := range lists {
		if !slices.Equal(c[0], c[1]) {
			t.Errorf("%s = %v, want %v", name, c[0], c[1])
		}
	}
	if !slices.Contains(p.Genres, "単体作品") {
		t.Errorf("genres = %v, want 単体作品 included", p.Genres)
	}
}

func TestParseProductNotFound(t *testing.T) {
	if _, err := parseProduct([]byte("<html><body>not found</body></html>")); err != ErrProductNotFound {
		t.Errorf("err = %v, want ErrProductNotFound", err)
	}
}

func TestParseSearch(t *testing.T) {
	html := `<ul>
<li class="product_list_item"><h5><a href="/product/product_detail/002HODV-22136/"><img></a></h5></li>
<li class="product_list_item"><h5><a href="/product/product_detail/ABF-012/"><img></a></h5></li>
<li class="product_list_item"><h5><a href="/search/other"><img></a></h5></li>
</ul>`
	ids, err := parseSearch([]byte(html))
	if err != nil {
		t.Fatal(err)
	}
	if want := []string{"002HODV-22136", "ABF-012"}; !slices.Equal(ids, want) {
		t.Errorf("ids = %v, want %v", ids, want)
	}
}

func TestSearchURL(t *testing.T) {
	got, err := searchURL("2026-11-01", "2026-11-27", 2)
	if err != nil {
		t.Fatal(err)
	}
	want := baseURL + "/search/cSearch.php?list_cnt=120&page=2&sale_start_range=2026.11.01-2026.11.27&search_word=&sort=new&type=top"
	if got != want {
		t.Errorf("url = %s, want %s", got, want)
	}
	if _, err := searchURL("2026/11/01", "", 1); err == nil {
		t.Error("invalid date should fail")
	}
}

func TestReservationURL(t *testing.T) {
	want := baseURL + "/search/cSearch.php?list_cnt=120&page=1&range=reservation&sort=new&type=top"
	if got := listURL(url.Values{"range": {"reservation"}}, 1); got != want {
		t.Errorf("url = %s, want %s", got, want)
	}
}
