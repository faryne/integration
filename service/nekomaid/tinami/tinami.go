package tinami

import (
	"encoding/xml"
	"fmt"
	"time"

	"faryne.dev/config"
	"faryne.dev/model/entity/nekomaid"
	"faryne.dev/model/enum"
	nm "faryne.dev/service/nekomaid"
)

type instance struct {
	ApiKey string `json:"api_key"`
	Base   string `json:"base"`
}

func New() nm.RetrieverInterface {
	cfg := config.EnvConfig()
	return &instance{
		ApiKey: cfg.NekomaidTinamiKey,
		Base:   "https://www.tinami.com/api",
	}
}

type image struct {
	Url string `xml:"url"`
}

type Response struct {
	Stat string `xml:"stat,attr"`
	Err  struct {
		Msg string `xml:"msg,attr"`
	} `xml:"err"`
	Content struct {
		Title   string `xml:"title"`
		Creator struct {
			Id   int64  `xml:"id,attr"`
			Name string `xml:"name"`
		} `xml:"creator"`
		AgeLevel    int64  `xml:"age_level"`
		Description string `xml:"description"`
		Type        string `xml:"type,attr"`
		Image       image  `xml:"image"`
		Images      struct {
			Items []image `xml:"image"`
		} `xml:"images"`
		Tags struct {
			Items []string `xml:"tag"`
		} `xml:"tags"`
	} `xml:"content"`
}

func (i *instance) Login() error {
	return nil
}

func (i *instance) Get(id string) (*nekomaid.ArtworkMain, error) {
	// models=1：模型作品有多張圖時，要帶這個參數才會全部回傳
	apiUrl := fmt.Sprintf("%s/content/info?api_key=%s&cont_id=%s&models=1", i.Base, i.ApiKey, id)
	resp, err := httpGet(apiUrl)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	var result Response
	if err := xml.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, err
	}
	if err := checkResponse(&result); err != nil {
		return nil, err
	}

	return i.parseGetArtwork(id, &result)
}

func (i *instance) parseGetArtwork(id string, response *Response) (*nekomaid.ArtworkMain, error) {
	var o = &nekomaid.ArtworkMain{
		Site:      enum.NekomaidSiteTinami,
		AuthorId:  fmt.Sprintf("%d", response.Content.Creator.Id),
		ArtworkId: "ti" + id,
		Title:     response.Content.Title,
		IsR18:     response.Content.AgeLevel > 1,
		CreatedOn: time.Now(),
	}

	var photos []nekomaid.ArtworkPhoto
	var thumbs nm.ArtworkThumbs

	for idx, imageURL := range response.imageURLs() {
		p, t, err := i.getImageUpload(o.AuthorId, o.ArtworkId, imageURL, idx)
		if err != nil {
			return nil, err
		}
		if idx == 0 {
			thumbs = t
		}
		photos = append(photos, p)
	}

	o.FullContent = nekomaid.ArtworkMainFullContent{
		From:        enum.NekomaidSiteTinami,
		AuthorId:    o.AuthorId,
		ArtworkId:   o.ArtworkId,
		IsR18:       map[bool]int{true: 1, false: 0}[o.IsR18],
		Title:       o.Title,
		Author:      response.Content.Creator.Name,
		Photos:      photos,
		Tags:        response.Content.Tags.Items,
		Thumb:       thumbs.Thumb,
		Thumb480:    thumbs.Thumb480,
		PreviewUrl:  fmt.Sprintf(nm.PreviewUrlPattern, enum.NekomaidSiteTinami, o.AuthorId, o.ArtworkId),
		Description: response.Content.Description,
	}

	return o, nil
}

func (i *instance) getImageUpload(authorId, artworkId string, u string, idx int) (nekomaid.ArtworkPhoto, nm.ArtworkThumbs, error) {
	resp, err := httpGet(u)
	if err != nil {
		return nekomaid.ArtworkPhoto{}, nm.ArtworkThumbs{}, err
	}
	defer resp.Body.Close()

	return nm.UploadImage(enum.NekomaidSiteTinami, authorId, artworkId, resp, idx)
}
