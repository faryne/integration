package nekomaid

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"time"

	"faryne.dev/model/entity/nekomaid"
	"faryne.dev/model/enum"
	"faryne.dev/service/client"
)

const (
	appReleaseRepoAPI    = "https://api.github.com/repos/faryne/integration"
	appReleaseTagPrefix  = "nekomaid-android-v"
	appReleaseCacheKey   = "nekomaid:app-release"
	appReleaseCacheTTL   = 10 * time.Minute
	appReleaseAPITimeout = 10 * time.Second
)

// ErrAppReleaseNotFound 還沒有發佈過正式版
var ErrAppReleaseNotFound = errors.New("app release not found")

var errGitHubNotFound = errors.New("github resource not found")

type gitHubRef struct {
	Ref string `json:"ref"`
}

type gitHubRelease struct {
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

// LatestAppRelease 查詢 Android 版的最新正式版本，結果快取 10 分鐘（GitHub 未登入的 API 每小時只能呼叫 60 次）
func LatestAppRelease(ctx context.Context) (*nekomaid.AppRelease, error) {
	r := client.GetRedis(enum.RedisDefault)
	if r != nil {
		var cached *nekomaid.AppRelease
		if raw, err := r.Get(appReleaseCacheKey).Bytes(); err == nil && json.Unmarshal(raw, &cached) == nil {
			if cached == nil {
				return nil, ErrAppReleaseNotFound
			}
			return cached, nil
		}
	}

	release, err := fetchLatestAppRelease(ctx, appReleaseRepoAPI)
	if err != nil && !errors.Is(err, ErrAppReleaseNotFound) {
		return nil, err
	}
	// 還沒發佈時存 null，也不用每次都問 GitHub
	if r != nil {
		if raw, marshalErr := json.Marshal(release); marshalErr == nil {
			r.Set(appReleaseCacheKey, raw, appReleaseCacheTTL)
		}
	}
	return release, err
}

// fetchLatestAppRelease 從版本最大的 tag 開始找。repo 裡還有 SteamLoom Writer 的 release，所以不能用 GitHub 的 latest；
// 剛推 tag、APK 還沒編譯好時沒有 release，要退回前一版
func fetchLatestAppRelease(ctx context.Context, repoAPI string) (*nekomaid.AppRelease, error) {
	ctx, cancel := context.WithTimeout(ctx, appReleaseAPITimeout)
	defer cancel()

	var refs []gitHubRef
	if err := getGitHub(ctx, repoAPI+"/git/matching-refs/tags/"+appReleaseTagPrefix, &refs); err != nil {
		return nil, err
	}
	for _, version := range sortedAppVersions(refs) {
		var release gitHubRelease
		err := getGitHub(ctx, repoAPI+"/releases/tags/"+appReleaseTagPrefix+version, &release)
		if errors.Is(err, errGitHubNotFound) {
			continue
		}
		if err != nil {
			return nil, err
		}
		if result := toAppRelease(version, release); result != nil {
			return result, nil
		}
	}
	return nil, ErrAppReleaseNotFound
}

func toAppRelease(version string, release gitHubRelease) *nekomaid.AppRelease {
	if release.Draft || release.Prerelease {
		return nil
	}
	for _, asset := range release.Assets {
		if strings.HasSuffix(asset.Name, ".apk") {
			return &nekomaid.AppRelease{
				Version:     version,
				Notes:       strings.TrimSpace(release.Body),
				DownloadURL: asset.DownloadURL,
				Size:        asset.Size,
				SHA256:      strings.TrimPrefix(asset.Digest, "sha256:"),
				PublishedAt: release.PublishedAt,
			}
		}
	}
	return nil
}

// sortedAppVersions 取出 major.minor.patch 格式的版本，由新到舊（GitHub 依字母排序，1.10.0 會排在 1.9.0 前面）
func sortedAppVersions(refs []gitHubRef) []string {
	versions := make([]string, 0, len(refs))
	for _, ref := range refs {
		version := strings.TrimPrefix(ref.Ref, "refs/tags/"+appReleaseTagPrefix)
		if parseAppVersion(version) != nil {
			versions = append(versions, version)
		}
	}
	slices.SortFunc(versions, func(a, b string) int {
		return slices.Compare(parseAppVersion(b), parseAppVersion(a))
	})
	return versions
}

func parseAppVersion(version string) []int {
	parts := strings.Split(version, ".")
	if len(parts) != 3 {
		return nil
	}
	numbers := make([]int, len(parts))
	for i, part := range parts {
		n, err := strconv.Atoi(part)
		if err != nil || n < 0 {
			return nil
		}
		numbers[i] = n
	}
	return numbers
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
	switch resp.StatusCode {
	case http.StatusOK:
		return json.NewDecoder(resp.Body).Decode(out)
	case http.StatusNotFound:
		return errGitHubNotFound
	default:
		return fmt.Errorf("github api returned %s", resp.Status)
	}
}
