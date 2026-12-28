package nekomaid

import (
	"bytes"
	"context"
	"image"
	"image/color"
	"image/jpeg"
	"path"
	"strings"

	"faryne.dev/config"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/s3"
	"github.com/aws/aws-sdk-go-v2/service/s3/types"
	"github.com/disintegration/imaging"
)

const (
	thumb480Width   = 480
	thumb480Quality = 80
)

// ArtworkThumbs 一件作品的縮圖網址；兩個欄位都空代表這張圖不是第一張，沒有產生縮圖
type ArtworkThumbs struct {
	Thumb    string // 長邊 120 px，網站與 RSS 使用
	Thumb480 string // 寬 480 px，Android App 使用
}

// encodeThumb480 縮成寬 480 px 的 JPEG：高度依比例、原圖較窄時不放大，透明底補白
func encodeThumb480(img image.Image) ([]byte, error) {
	if img.Bounds().Dx() > thumb480Width {
		img = imaging.Resize(img, thumb480Width, 0, imaging.Lanczos)
	}
	bounds := img.Bounds()
	canvas := imaging.New(bounds.Dx(), bounds.Dy(), color.White)
	canvas = imaging.Overlay(canvas, img, image.Point{}, 1)

	var b bytes.Buffer
	if err := jpeg.Encode(&b, canvas, &jpeg.Options{Quality: thumb480Quality}); err != nil {
		return nil, err
	}
	return b.Bytes(), nil
}

// thumb480Key 480 縮圖跟著 120 縮圖放同一個目錄：xxx_thumb.png → xxx_thumb480.jpg；檔名不符合 _thumb 規則的直接接在後面
func thumb480Key(thumbKey string) string {
	return strings.TrimSuffix(strings.TrimSuffix(thumbKey, path.Ext(thumbKey)), "_thumb") + "_thumb480.jpg"
}

// uploadThumb480 產生並上傳 480 縮圖，回傳完整網址
func uploadThumb480(ctx context.Context, s3Client *s3.Client, img image.Image, thumbKey string) (string, error) {
	data, err := encodeThumb480(img)
	if err != nil {
		return "", err
	}
	key := thumb480Key(thumbKey)
	if _, err := s3Client.PutObject(ctx, &s3.PutObjectInput{
		Bucket:      aws.String(config.EnvConfig().NekomaidBucket),
		Key:         aws.String(key),
		Body:        bytes.NewReader(data),
		ContentType: aws.String("image/jpeg"),
		ACL:         types.ObjectCannedACLPublicRead,
	}); err != nil {
		return "", err
	}
	return getDomain() + "/" + key, nil
}
