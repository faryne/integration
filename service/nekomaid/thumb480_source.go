package nekomaid

import (
	"archive/zip"
	"bytes"
	"cmp"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	"io"
	"os"
	"os/exec"
	"path"
	"path/filepath"
	"slices"
	"strings"

	"faryne.dev/config"
	"faryne.dev/model/entity/nekomaid"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/s3"
)

// thumb480MaxPixels 超過這個像素數就不解碼，避免壞圖或超大圖吃光正式機的記憶體
const thumb480MaxPixels = 100_000_000

// thumb480Source 補做一件作品需要的 S3 key
type thumb480Source struct {
	ThumbKey string
	PhotoKey string // 第一張圖或 WebM
	ZipKey   string // 動圖的原始 zip；沒有時為空字串
}

// parseThumb480Source 只解析用得到的欄位；舊資料其他欄位的型別不一定符合 ArtworkMainFullContent
func parseThumb480Source(raw string) (thumb480Source, error) {
	var content struct {
		Thumb  string `json:"thumb"`
		Photos []struct {
			Filename string `json:"filename"`
			Url      string `json:"url"`
			Original string `json:"original"`
		} `json:"photos"`
	}
	var source thumb480Source
	if err := json.Unmarshal([]byte(raw), &content); err != nil {
		return source, fmt.Errorf("parse full_content: %w", err)
	}
	if len(content.Photos) == 0 {
		return source, errors.New("artwork has no photos")
	}
	photo := content.Photos[0]
	// 網址是實際拿來顯示的，優先採用；舊資料的 filename 不一定是 S3 key
	source.PhotoKey = cmp.Or(ownedS3Key(photo.Url), photo.Filename)
	if source.PhotoKey == "" {
		return source, errors.New("artwork photo is not in our bucket")
	}
	if zipKey := ownedS3Key(photo.Original); strings.EqualFold(path.Ext(zipKey), ".zip") {
		source.ZipKey = zipKey
	}
	source.ThumbKey = cmp.Or(ownedS3Key(content.Thumb), "thumb/"+source.PhotoKey)
	return source, nil
}

// addThumb480 在 full_content 加上 thumb_480
func addThumb480(raw, thumbURL string) (string, error) {
	return setContentField(raw, "thumb_480", thumbURL)
}

// setContentField 設定 full_content 的一個欄位，其他欄位的內容原封不動
func setContentField(raw, field string, fieldValue any) (string, error) {
	var content map[string]json.RawMessage
	if err := json.Unmarshal([]byte(raw), &content); err != nil {
		return "", fmt.Errorf("parse full_content: %w", err)
	}
	value, err := json.Marshal(fieldValue)
	if err != nil {
		return "", err
	}
	content[field] = value
	data, err := json.Marshal(content)
	if err != nil {
		return "", err
	}
	return nekomaid.EscapeNonASCIIJSON(data), nil
}

// loadThumb480Image 從 S3 取得要縮的圖：動圖優先用 zip 的第一格，zip 沒有或讀不到時改從 WebM 取
func loadThumb480Image(ctx context.Context, s3Client *s3.Client, source thumb480Source) (image.Image, error) {
	isVideo := strings.EqualFold(path.Ext(source.PhotoKey), ".webm")
	if isVideo && source.ZipKey != "" {
		if data, err := readS3Object(ctx, s3Client, source.ZipKey); err == nil {
			if img, err := firstZipFrame(data); err == nil {
				return img, nil
			}
		}
	}
	data, err := readS3Object(ctx, s3Client, source.PhotoKey)
	if err != nil {
		return nil, err
	}
	if isVideo {
		return firstVideoFrame(ctx, data)
	}
	return decodeLimitedImage(data)
}

func readS3Object(ctx context.Context, s3Client *s3.Client, key string) ([]byte, error) {
	resp, err := s3Client.GetObject(ctx, &s3.GetObjectInput{Bucket: aws.String(config.EnvConfig().NekomaidBucket), Key: aws.String(key)})
	if err != nil {
		return nil, fmt.Errorf("read %s: %w", key, err)
	}
	defer resp.Body.Close()
	return io.ReadAll(resp.Body)
}

func decodeLimitedImage(data []byte) (image.Image, error) {
	cfg, _, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil {
		return nil, fmt.Errorf("decode image: %w", err)
	}
	if cfg.Width*cfg.Height > thumb480MaxPixels {
		return nil, fmt.Errorf("image is too large: %dx%d", cfg.Width, cfg.Height)
	}
	img, _, err := image.Decode(bytes.NewReader(data))
	return img, err
}

// firstZipFrame 影格檔名是連號（000000.jpg…），檔名最小的就是第一格
func firstZipFrame(data []byte) (image.Image, error) {
	reader, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return nil, err
	}
	files := slices.DeleteFunc(slices.Clone(reader.File), func(f *zip.File) bool {
		return !slices.Contains([]string{".jpg", ".jpeg", ".png", ".gif"}, strings.ToLower(path.Ext(f.Name)))
	})
	if len(files) == 0 {
		return nil, errors.New("ugoira zip has no frames")
	}
	first := slices.MinFunc(files, func(a, b *zip.File) int { return cmp.Compare(a.Name, b.Name) })
	rc, err := first.Open()
	if err != nil {
		return nil, err
	}
	defer rc.Close()
	frame, err := io.ReadAll(rc)
	if err != nil {
		return nil, err
	}
	return decodeLimitedImage(frame)
}

func firstVideoFrame(ctx context.Context, data []byte) (image.Image, error) {
	dir, err := os.MkdirTemp("", "nekomaid-thumb480-*")
	if err != nil {
		return nil, err
	}
	defer os.RemoveAll(dir)
	input := filepath.Join(dir, "input.webm")
	if err := os.WriteFile(input, data, 0600); err != nil {
		return nil, err
	}
	var stderr bytes.Buffer
	cmd := exec.CommandContext(ctx, "ffmpeg", "-hide_banner", "-loglevel", "error", "-i", input, "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-")
	cmd.Stderr = &stderr
	frame, err := cmd.Output()
	if err != nil {
		return nil, fmt.Errorf("read first webm frame: %w: %s", err, strings.TrimSpace(stderr.String()))
	}
	return decodeLimitedImage(frame)
}
