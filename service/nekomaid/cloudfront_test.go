package nekomaid

import (
	"crypto/rand"
	"crypto/rsa"
	"testing"
	"time"

	"faryne.dev/config"
	"github.com/stretchr/testify/require"
)

// 作品詳情快取的最後一刻才被讀到時，裡面的簽名網址也必須還沒過期。
func TestSignedURLOutlivesArtworkDetailCache(t *testing.T) {
	env := config.EnvConfig()
	originalID, originalFile := env.CloudFrontKeyPairID, env.CloudFrontPrivateKeyFile
	env.CloudFrontKeyPairID, env.CloudFrontPrivateKeyFile = "test-key", "unused-because-key-is-preloaded"
	t.Cleanup(func() {
		env.CloudFrontKeyPairID, env.CloudFrontPrivateKeyFile = originalID, originalFile
	})

	key, err := rsa.GenerateKey(rand.Reader, 2048)
	require.NoError(t, err)
	now := time.Date(2026, 12, 28, 0, 0, 0, 0, time.UTC)
	signer := &cloudFrontURLSigner{
		privateKey: key,
		cache:      make(map[string]cachedSignedURL),
		now:        func() time.Time { return now },
	}
	const resource = "https://cdn.example.com/pixiv/1.webm"

	first, err := signer.sign(resource)
	require.NoError(t, err)

	// 剛簽好的短時間內重用同一個網址，瀏覽器才吃得到圖片快取
	now = now.Add(4 * time.Minute)
	reused, err := signer.sign(resource)
	require.NoError(t, err)
	require.Equal(t, first, reused)

	// 不管什麼時間點簽名，放進詳情快取後都要撐到快取結束
	for range 12 {
		now = now.Add(7 * time.Minute)
		_, err = signer.sign(resource)
		require.NoError(t, err)
		require.True(t, signer.cache[resource].expiresAt.After(now.Add(artworkDetailCacheTTL)))
	}
}
