package apprelease

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"time"
)

const releasesPerPage = 100

type gitHubRelease struct {
	TagName     string    `json:"tag_name"`
	Body        string    `json:"body"`
	Draft       bool      `json:"draft"`
	Prerelease  bool      `json:"prerelease"`
	PublishedAt time.Time `json:"published_at"`
	Assets      []struct {
		Name        string `json:"name"`
		Size        int64  `json:"size"`
		Digest      string `json:"digest"` // sha256:<hex>
		DownloadURL string `json:"browser_download_url"`
	} `json:"assets"`
}

// fetchGitHubReleases 讀完 repo 的所有 release（各個 App 混在一起），一頁 100 筆
func fetchGitHubReleases(ctx context.Context, repoAPI string) ([]gitHubRelease, error) {
	var all []gitHubRelease
	for page := 1; ; page++ {
		url := fmt.Sprintf("%s/releases?per_page=%d&page=%d", repoAPI, releasesPerPage, page)
		var releases []gitHubRelease
		if err := getGitHub(ctx, url, &releases); err != nil {
			return nil, err
		}
		all = append(all, releases...)
		if len(releases) < releasesPerPage {
			return all, nil
		}
	}
}

func getGitHub(ctx context.Context, url string, out any) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return err
	}
	req.Header.Set("Accept", "application/vnd.github+json")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("github api returned %s", resp.Status)
	}
	return json.NewDecoder(resp.Body).Decode(out)
}
