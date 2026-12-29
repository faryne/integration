package nekomaid

import (
	"bytes"
	"context"
	"crypto/md5"
	"encoding/hex"
	"errors"
	"fmt"
	"image"
	_ "image/gif"
	"image/jpeg"
	"image/png"
	"io"
	"math/rand"
	"net/http"
	"net/url"
	"strconv"
	"strings"

	"faryne.dev/config"
	"faryne.dev/model/entity/nekomaid"
	"faryne.dev/model/enum"
	repo "faryne.dev/repository/nekomaid"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/s3"
	"github.com/aws/aws-sdk-go-v2/service/s3/types"
	"github.com/disintegration/imaging"
	"gorm.io/gorm"
)

const Home = "https://neko.maid.tw"

// domains 本站 CDN，新檔案的網址從這裡隨機挑一個
var domains = []string{
	"https://pcdn1.ha2.tw",
	"https://pcdn2.ha2.tw",
	"https://cdn-pixiv.maid.tw",
	"https://cdn-pixiv.maid.im",
}

// legacyDomains 只有舊作品還在用的 CDN 網域，跟 domains 指向同一個 bucket；不再用來產生新網址
var legacyDomains = []string{"https://cdn-pixiv.lolita.tw"}

// RetrieverInterface 作為介面控制需實作的項目
type RetrieverInterface interface {
	// Login 執行登入
	Login() error
	Get(id string) (*nekomaid.ArtworkMain, error)
}

func UploadImage(site enum.NekomaidSite, authorId, artworkId string, reader *http.Response, idx int) (nekomaid.ArtworkPhoto, ArtworkThumbs, error) {
	var o = nekomaid.ArtworkPhoto{}
	var thumbs ArtworkThumbs

	// 這裡先讀取 body 到 buffer，因為我們需要重複讀取 (Decode, MD5, S3 upload)
	data, err := io.ReadAll(reader.Body)
	if err != nil {
		return o, thumbs, err
	}

	img, format, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return o, thumbs, err
	}

	// 將 image 物件轉換為 bytes，並且算出 hashId
	b := new(bytes.Buffer)
	// 解出副檔名
	o.Ext = format
	if strings.ToLower(format) == "jpeg" { // 碰到是 jpeg 時，副檔名改為 jpg
		o.Ext = "jpg"
		if err := jpeg.Encode(b, img, &jpeg.Options{Quality: 80}); err != nil {
			return o, thumbs, err
		}
	} else if strings.ToLower(format) == "png" {
		if err := png.Encode(b, img); err != nil {
			return o, thumbs, err
		}
	} else {
		// 其他格式 (如 gif) 直接寫回 buffer 或處理
		b.Write(data)
	}

	m := md5.New()
	m.Write(b.Bytes())
	hashId := hex.EncodeToString(m.Sum(nil))[0:5]

	o.Size = int(int64(b.Len()))
	o.Height = img.Bounds().Dy()
	o.Width = img.Bounds().Dx()
	o.Mime = http.DetectContentType(b.Bytes())
	o.Index = idx
	o.FileId = artworkId
	o.KeyId = hashId

	// 處理 Raw 的網址內容，避免重要資訊暴露
	imageUrl, _ := url.Parse(reader.Request.URL.String())
	values := imageUrl.Query()
	values.Del("api_key")
	imageUrl.RawQuery = values.Encode()
	o.Raw = imageUrl.String()
	o.Original = o.Raw

	cfg := config.EnvConfig()
	s3Client := newS3Client(context.TODO())

	// 處理縮圖
	if idx == 0 {
		thumbFilename := fmt.Sprintf("%s_%s_thumb.%s", artworkId, hashId, o.Ext)
		thumbKey := nekomaidThumbObjectKey(site, authorId, thumbFilename)
		thumbs.Thumb = getDomain() + "/" + thumbKey // 設定縮圖完整網址
		var width, height = 120, 0
		if img.Bounds().Dx() < img.Bounds().Dy() {
			width = 0
			height = 120
		}
		newImage := imaging.Resize(img, width, height, imaging.Lanczos)

		var thumbBytes = new(bytes.Buffer)
		if o.Ext == "jpg" {
			jpeg.Encode(thumbBytes, newImage, nil)
		} else {
			png.Encode(thumbBytes, newImage)
		}

		_, err := s3Client.PutObject(context.TODO(), &s3.PutObjectInput{
			Bucket:      aws.String(cfg.NekomaidBucket),
			Key:         aws.String(thumbKey),
			Body:        bytes.NewReader(thumbBytes.Bytes()),
			ContentType: aws.String(http.DetectContentType(thumbBytes.Bytes())),
			ACL:         types.ObjectCannedACLPublicRead,
		})
		if err != nil {
			return o, thumbs, fmt.Errorf("failed to upload thumbnail to s3: %w", err)
		}
		if thumbs.Thumb480, err = uploadThumb480(context.TODO(), s3Client, img, thumbKey); err != nil {
			return o, thumbs, fmt.Errorf("failed to upload 480 thumbnail to s3: %w", err)
		}
	}

	// 計算圖片真實路徑
	filenamePattern := "%s_%s.%s"
	var filename = fmt.Sprintf(filenamePattern, artworkId, o.KeyId, o.Ext)
	if idx > 0 {
		filename = fmt.Sprintf(filenamePattern, artworkId, o.KeyId+"_p"+strconv.Itoa(idx), o.Ext)
	}
	objectKey := nekomaidObjectKey(site, authorId, filename)
	o.Filename = objectKey
	o.Url = getDomain() + "/" + objectKey

	_, err = s3Client.PutObject(context.TODO(), &s3.PutObjectInput{
		Bucket:      aws.String(cfg.NekomaidBucket),
		Key:         aws.String(objectKey),
		Body:        bytes.NewReader(b.Bytes()),
		ContentType: aws.String(o.Mime),
		ACL:         types.ObjectCannedACLPublicRead,
	})
	if err != nil {
		// 如果主圖片上傳失敗，且如果已經上傳了縮圖，這裡可能需要考慮是否要刪除縮圖
		// 但為了簡化，我們先回傳錯誤，讓外層的 RetrieveAndSave 統一處理清理邏輯
		return o, thumbs, fmt.Errorf("failed to upload main image to s3: %w", err)
	}

	return o, thumbs, nil
}

func nekomaidObjectKey(site enum.NekomaidSite, authorId, filename string) string {
	return strings.Join([]string{
		cleanS3PathSegment(string(site)),
		cleanS3PathSegment(authorId),
		cleanS3PathSegment(filename),
	}, "/")
}

func nekomaidThumbObjectKey(site enum.NekomaidSite, authorId, filename string) string {
	return strings.Join([]string{
		"thumb",
		cleanS3PathSegment(string(site)),
		cleanS3PathSegment(authorId),
		cleanS3PathSegment(filename),
	}, "/")
}

func ugoiraObjectKey(site enum.NekomaidSite, artworkId, filename string) string {
	return strings.Join([]string{
		"ugoira",
		cleanS3PathSegment(string(site)),
		cleanS3PathSegment(artworkId),
		cleanS3PathSegment(filename),
	}, "/")
}

func cleanS3PathSegment(segment string) string {
	segment = strings.TrimSpace(strings.Trim(segment, "/"))
	segment = strings.ReplaceAll(segment, "/", "_")
	if segment == "" {
		return "_"
	}
	return segment
}

func s3KeyFromURL(rawURL string) string {
	u, err := url.Parse(rawURL)
	if err != nil {
		return ""
	}
	return strings.TrimPrefix(u.EscapedPath(), "/")
}

func UploadUgoira(site enum.NekomaidSite, artworkId string, webmData, zipData []byte, preview image.Image, rawURL string, duration float64) (nekomaid.ArtworkPhoto, ArtworkThumbs, error) {
	var o = nekomaid.ArtworkPhoto{}
	var thumbs ArtworkThumbs
	if len(webmData) == 0 {
		return o, thumbs, fmt.Errorf("ugoira webm data is empty")
	}
	if len(zipData) == 0 {
		return o, thumbs, fmt.Errorf("ugoira zip data is empty")
	}
	if preview == nil {
		return o, thumbs, fmt.Errorf("ugoira preview image is nil")
	}

	m := md5.New()
	m.Write(webmData)
	hashId := hex.EncodeToString(m.Sum(nil))[0:5]

	cfg := config.EnvConfig()
	s3Client := newS3Client(context.TODO())

	webmKey := ugoiraObjectKey(site, artworkId, fmt.Sprintf("%s_%s.webm", artworkId, hashId))
	zipKey := ugoiraObjectKey(site, artworkId, fmt.Sprintf("%s_%s.zip", artworkId, hashId))
	thumbKey := nekomaidThumbObjectKey(site, artworkId, fmt.Sprintf("%s_%s_thumb.png", artworkId, hashId))
	domain := getDomain()

	newImage := imaging.Resize(preview, 120, 0, imaging.Lanczos)
	if preview.Bounds().Dx() < preview.Bounds().Dy() {
		newImage = imaging.Resize(preview, 0, 120, imaging.Lanczos)
	}
	var thumbBytes bytes.Buffer
	if err := png.Encode(&thumbBytes, newImage); err != nil {
		return o, thumbs, err
	}

	if _, err := s3Client.PutObject(context.TODO(), &s3.PutObjectInput{
		Bucket:      aws.String(cfg.NekomaidBucket),
		Key:         aws.String(thumbKey),
		Body:        bytes.NewReader(thumbBytes.Bytes()),
		ContentType: aws.String("image/png"),
		ACL:         types.ObjectCannedACLPublicRead,
	}); err != nil {
		return o, thumbs, fmt.Errorf("failed to upload ugoira thumbnail to s3: %w", err)
	}
	thumbs.Thumb = domain + "/" + thumbKey
	var err error
	if thumbs.Thumb480, err = uploadThumb480(context.TODO(), s3Client, preview, thumbKey); err != nil {
		return o, thumbs, fmt.Errorf("failed to upload ugoira 480 thumbnail to s3: %w", err)
	}

	if _, err := s3Client.PutObject(context.TODO(), &s3.PutObjectInput{
		Bucket:      aws.String(cfg.NekomaidBucket),
		Key:         aws.String(zipKey),
		Body:        bytes.NewReader(zipData),
		ContentType: aws.String("application/zip"),
		ACL:         types.ObjectCannedACLPublicRead,
	}); err != nil {
		return o, thumbs, fmt.Errorf("failed to upload ugoira zip to s3: %w", err)
	}

	if _, err := s3Client.PutObject(context.TODO(), &s3.PutObjectInput{
		Bucket:      aws.String(cfg.NekomaidBucket),
		Key:         aws.String(webmKey),
		Body:        bytes.NewReader(webmData),
		ContentType: aws.String("video/webm"),
		ACL:         types.ObjectCannedACLPublicRead,
	}); err != nil {
		return o, thumbs, fmt.Errorf("failed to upload ugoira webm to s3: %w", err)
	}

	raw, _ := url.Parse(rawURL)
	if raw != nil {
		values := raw.Query()
		values.Del("api_key")
		raw.RawQuery = values.Encode()
		o.Raw = raw.String()
	}

	o.Ext = "webm"
	o.FileId = artworkId
	o.Filename = webmKey
	o.Height = preview.Bounds().Dy()
	o.Index = 0
	o.KeyId = hashId
	o.Mime = "video/webm"
	o.Original = domain + "/" + zipKey
	o.Size = len(webmData)
	o.Url = domain + "/" + webmKey
	o.Width = preview.Bounds().Dx()
	o.Duration = duration

	return o, thumbs, nil
}

func getDomain() string {
	return domains[rand.Intn(len(domains))]
}

type Retriever struct {
	repository *repo.NekomaidRepository
}

func NewRetriever() *Retriever {
	return &Retriever{
		repository: repo.NewNekomaidRepository(),
	}
}

// ErrRetrieveForbidden 畫師或作品在禁抓名單裡
var ErrRetrieveForbidden = errors.New("此畫師的作品不允許被抓取")

// AlreadyRetrievedError 作品已經收錄；URL 是本站作品頁
type AlreadyRetrievedError struct {
	URL string
}

func (AlreadyRetrievedError) Error() string { return "此作品已被抓取過" }

// CheckRetrievable 抓圖前先確認作品沒有被禁、也還沒收錄。要在下載圖片之前檢查：檔名由圖片內容決定，
// 重抓會寫到同一個 S3 物件，事後才發現重複就分不出哪些是舊作品的檔案。authorID 空字串時由站內資料反查。
func (r *Retriever) CheckRetrievable(site enum.NekomaidSite, authorID, artworkID string) error {
	forbiddenRepo := repo.NewForbiddenRepository()
	if authorID == "" {
		var err error
		authorID, err = forbiddenRepo.AuthorOfArtwork(site, artworkID)
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil // 站內沒有這件作品；畫師是否被禁要等抓到資料才知道
		} else if err != nil {
			return err
		}
	}
	if forbidden, err := forbiddenRepo.IsForbidden(site, authorID, artworkID); err != nil {
		return err
	} else if forbidden {
		return ErrRetrieveForbidden
	}
	if exists, err := r.repository.CheckExists(site, authorID, artworkID); err != nil {
		return err
	} else if exists {
		return AlreadyRetrievedError{URL: ArtworkPreviewURL(site, authorID, artworkID)}
	}
	return nil
}

// urlArtworkID 網址用的作品 ID：TINAMI 在站內存成 ti123，網址只放數字（作品頁兩種都接受）
func urlArtworkID(site enum.NekomaidSite, artworkID string) string {
	if site == enum.NekomaidSiteTinami {
		return strings.TrimPrefix(artworkID, "ti")
	}
	return artworkID
}

// ArtworkPreviewURL 本站作品頁網址
func ArtworkPreviewURL(site enum.NekomaidSite, authorID, artworkID string) string {
	return fmt.Sprintf("%s/%s/%s/%s", Home, site, authorID, urlArtworkID(site, artworkID))
}

func (r *Retriever) RetrieveAndSave(ctx context.Context, site enum.NekomaidSite, artworkId string, retriever RetrieverInterface) (string, error) {
	// 1. 執行抓取 (此時會觸發 UploadImage)
	artwork, err := retriever.Get(artworkId)
	if err != nil {
		return "", err
	}

	// 如果抓取成功但有圖片，準備清理邏輯
	cleanup := func() {
		DeleteImages(ctx, artwork.FullContent.Photos, artwork.FullContent.Thumb, artwork.FullContent.Thumb480)
	}

	// 2. 再確認一次：抓取前可能不知道畫師，也可能同時有人在抓同一件
	if err := r.CheckRetrievable(site, artwork.AuthorId, artwork.ArtworkId); err != nil {
		// 已收錄時不能清理：剛上傳的跟已收錄的是同一批 S3 物件，刪掉會讓舊作品的圖片消失
		if !errors.As(err, &AlreadyRetrievedError{}) {
			cleanup()
		}
		return "", err
	}

	// 3. 更新畫師暱稱
	if err := r.repository.UpdateAuthorNickname(site, artwork.AuthorId, artwork.FullContent.Author); err != nil {
		cleanup()
		return "", fmt.Errorf("failed to update author nickname: %w", err)
	}

	// 4. 儲存作品資料
	if err := r.repository.SaveArtwork(artwork); err != nil {
		// 同時抓同一件時，另一邊已經先存好；圖片是共用的，不能清理
		if errors.Is(err, gorm.ErrDuplicatedKey) {
			return "", AlreadyRetrievedError{URL: artwork.FullContent.PreviewUrl}
		}
		cleanup()
		return "", fmt.Errorf("failed to save artwork: %w", err)
	}
	if err := IndexArtwork(ctx, artwork); err != nil {
		cleanup()
		return "", fmt.Errorf("failed to index artwork: %w", err)
	}

	return artwork.FullContent.PreviewUrl, nil
}
