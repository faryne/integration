package retrieve

import (
	"context"
	"testing"

	nekomaidModel "faryne.dev/model/entity/nekomaid"
	"faryne.dev/model/enum"
	nekomaidService "faryne.dev/service/nekomaid"
	"github.com/stretchr/testify/require"
)

type fakeArtworkRetriever struct{}

func (fakeArtworkRetriever) Login() error { return nil }

func (fakeArtworkRetriever) Get(string) (*nekomaidModel.ArtworkMain, error) { return nil, nil }

type fakePreviewArtworkRetriever struct {
	fakeArtworkRetriever
	authorID string
	runAsync bool
}

func (r fakePreviewArtworkRetriever) GetPreview(string) (string, bool, error) {
	return r.authorID, r.runAsync, nil
}

type fakeArtworkSaver struct {
	called    bool
	site      enum.NekomaidSite
	artworkID string
	url       string
	checkErr  error
	checked   [2]string
}

func (s *fakeArtworkSaver) CheckRetrievable(_ enum.NekomaidSite, authorID, artworkID string) error {
	s.checked = [2]string{authorID, artworkID}
	return s.checkErr
}

func (s *fakeArtworkSaver) RetrieveAndSave(_ context.Context, site enum.NekomaidSite, artworkID string, _ nekomaidService.RetrieverInterface) (string, error) {
	s.called, s.site, s.artworkID = true, site, artworkID
	return s.url, nil
}

func TestArtworkRunsSynchronously(t *testing.T) {
	saver := &fakeArtworkSaver{url: "https://neko.maid.tw/nico/author/im123"}
	result, err := artwork(context.Background(), enum.NekomaidSiteNico, "im123", fakeArtworkRetriever{}, saver, func(func()) {
		t.Fatal("synchronous retrieve must not start a background task")
	})

	require.NoError(t, err)
	require.Equal(t, &Result{Status: "created", URL: saver.url}, result)
	require.True(t, saver.called)
	require.Equal(t, enum.NekomaidSiteNico, saver.site)
	require.Equal(t, "im123", saver.artworkID)
}

func TestArtworkQueuesLargePixivArtwork(t *testing.T) {
	saver := &fakeArtworkSaver{url: "https://neko.maid.tw/pixiv/author/123"}
	var task func()
	result, err := artwork(
		context.Background(),
		enum.NekomaidSitePixiv,
		"123",
		fakePreviewArtworkRetriever{authorID: "author", runAsync: true},
		saver,
		func(background func()) { task = background },
	)

	require.NoError(t, err)
	require.Equal(t, &Result{Status: "queued", URL: saver.url}, result)
	require.False(t, saver.called)
	require.NotNil(t, task)
	task()
	require.True(t, saver.called)
}

func TestNewArtworkRetrieverRejectsUnsupportedSite(t *testing.T) {
	_, err := newArtworkRetriever("unsupported")
	require.ErrorIs(t, err, ErrUnsupportedSite)
}

// 已收錄或禁抓要在下載圖片、放到背景之前就回報
func TestArtworkStopsBeforeDownload(t *testing.T) {
	for name, checkErr := range map[string]error{
		"已收錄": nekomaidService.AlreadyRetrievedError{URL: "https://neko.maid.tw/pixiv/author/123"},
		"禁抓":  nekomaidService.ErrRetrieveForbidden,
	} {
		t.Run(name, func(t *testing.T) {
			saver := &fakeArtworkSaver{checkErr: checkErr}
			_, err := artwork(context.Background(), enum.NekomaidSitePixiv, "123",
				fakePreviewArtworkRetriever{authorID: "author", runAsync: true}, saver,
				func(func()) { t.Fatal("must not start a background task") })

			require.ErrorIs(t, err, checkErr)
			require.Equal(t, [2]string{"author", "123"}, saver.checked)
			require.False(t, saver.called)
		})
	}
}

func TestStoredArtworkID(t *testing.T) {
	require.Equal(t, "123", storedArtworkID(enum.NekomaidSitePixiv, "123"))
	require.Equal(t, "im123", storedArtworkID(enum.NekomaidSiteNico, "123"))
	require.Equal(t, "im123", storedArtworkID(enum.NekomaidSiteNico, "im123"))
	require.Equal(t, "ti123", storedArtworkID(enum.NekomaidSiteTinami, "123"))
}
