// Package apprelease 查詢各個 Android App 放在 GitHub Releases 的正式版本
package apprelease

import (
	"context"
	"encoding/json"
	"errors"
	"slices"
	"strconv"
	"strings"
	"time"

	"faryne.dev/model/entity/apprelease"
	"faryne.dev/model/enum"
	"faryne.dev/service/client"
)

const (
	repoAPI    = "https://api.github.com/repos/faryne/integration"
	cacheTTL   = 10 * time.Minute
	apiTimeout = 10 * time.Second
)

// App 用 release 的 tag 前綴區分：同一個 repo 裡放了好幾個 App 的 release
type App struct {
	tagPrefix string
	cacheKey  string
}

var (
	Nekomaid = App{tagPrefix: "nekomaid-android-v", cacheKey: "nekomaid:app-releases"}
	Joyu     = App{tagPrefix: "joyu-android-v", cacheKey: "joyu:app-releases"}
)

// ErrNotFound 還沒有發佈過正式版
var ErrNotFound = errors.New("app release not found")

// List 所有正式版本，由新到舊；還沒發佈過時是空的。結果快取 10 分鐘（GitHub 未登入的 API 每小時只能呼叫 60 次）
func List(ctx context.Context, app App) ([]apprelease.Release, error) {
	r := client.GetRedis(enum.RedisDefault)
	if r != nil {
		var cached []apprelease.Release
		if raw, err := r.Get(app.cacheKey).Bytes(); err == nil && json.Unmarshal(raw, &cached) == nil {
			return cached, nil
		}
	}

	releases, err := fetch(ctx, repoAPI, app.tagPrefix)
	if err != nil {
		return nil, err
	}
	if r != nil {
		if raw, marshalErr := json.Marshal(releases); marshalErr == nil {
			r.Set(app.cacheKey, raw, cacheTTL)
		}
	}
	return releases, nil
}

// Latest 最新的正式版本；還沒發佈過時回 ErrNotFound
func Latest(ctx context.Context, app App) (*apprelease.Release, error) {
	releases, err := List(ctx, app)
	if err != nil {
		return nil, err
	}
	if len(releases) == 0 {
		return nil, ErrNotFound
	}
	return &releases[0], nil
}

// fetch 挑出這個 App 的正式版。剛推 tag、APK 還沒編譯好時沒有 release，自然不會列出來
func fetch(ctx context.Context, repoAPI, tagPrefix string) ([]apprelease.Release, error) {
	ctx, cancel := context.WithTimeout(ctx, apiTimeout)
	defer cancel()

	all, err := fetchGitHubReleases(ctx, repoAPI)
	if err != nil {
		return nil, err
	}
	releases := []apprelease.Release{}
	for _, item := range all {
		version, ok := strings.CutPrefix(item.TagName, tagPrefix)
		if !ok || parseVersion(version) == nil || item.Draft || item.Prerelease {
			continue
		}
		if release := toRelease(version, item); release != nil {
			releases = append(releases, *release)
		}
	}
	slices.SortFunc(releases, func(a, b apprelease.Release) int {
		return slices.Compare(parseVersion(b.Version), parseVersion(a.Version))
	})
	return releases, nil
}

// toRelease 沒有附 APK 的 release 不能下載，回 nil
func toRelease(version string, release gitHubRelease) *apprelease.Release {
	for _, asset := range release.Assets {
		if strings.HasSuffix(asset.Name, ".apk") {
			return &apprelease.Release{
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

// parseVersion 只收 major.minor.patch，其他格式回 nil
func parseVersion(version string) []int {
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
