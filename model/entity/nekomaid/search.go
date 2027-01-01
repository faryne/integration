package nekomaid

import "faryne.dev/model/entity"

type ArtworkSearchPhoto struct {
	Height float64 `json:"height"`
	Ratio  float64 `json:"ratio"`
	Size   int64   `json:"size,omitempty"` // 檔案大小（bytes）；ES 沒有存，只有作品詳情會從 MySQL 補上
	Url    string  `json:"url"`
	Width  float64 `json:"width"`
}

type ArtworkSearchResult struct {
	ArtworkId     string               `json:"artwork_id"`
	AuthorId      any                  `json:"author_id"`
	From          string               `json:"from"`
	Gif           int                  `json:"gif"`
	Photos        []ArtworkSearchPhoto `json:"photos"`
	PhotosCnt     int                  `json:"photos_cnt"`
	PublishedDt   int                  `json:"published_dt"`
	R18           bool                 `json:"r18"`
	TagCompletion []struct {
		Input string `json:"input"`
	} `json:"tag_completion"`
	Tags     []string `json:"tags"`
	Thumb    string   `json:"thumb"`
	Thumb480 string   `json:"thumb_480"`
	Title    string   `json:"title"`
	Type     string   `json:"type"`
}

type ArtworkSearchClearRow struct {
	ArtworkId    string               `json:"artwork_id"`
	AuthorId     string               `json:"author_id"`
	AuthorName   string               `json:"author_name,omitempty"` // 畫師名；ES 沒有存，從 MySQL 補上，查不到時沒有這個欄位
	From         string               `json:"from"`
	Gif          bool                 `json:"gif"`
	IsAnimated   bool                 `json:"is_animated"`
	Photos       []ArtworkSearchPhoto `json:"photos"`
	PhotosCnt    int                  `json:"photos_cnt"`
	PublishedDt  int                  `json:"published_dt"`
	R18          bool                 `json:"r18"`
	IsR18        bool                 `json:"is_r18"`
	Tags         []string             `json:"tags"`
	Thumb        string               `json:"thumb"`
	Thumb480     string               `json:"thumb_480,omitempty"` // 寬 480 px 的縮圖；舊作品補做完之前沒有這個欄位
	Title        string               `json:"title"`
	Type         string               `json:"type"`
	NekomaidLink string               `json:"nekomaid_link"`
}

type ArtworkSearchPayload struct {
	Author       *ArtworkAuthor          `json:"author,omitempty"`
	Items        []ArtworkSearchClearRow `json:"items"`
	Artworks     []ArtworkSearchClearRow `json:"artworks"`
	RelativeTags []string                `json:"relative_tags"`
	Aggregations map[string][]string     `json:"aggregations,omitempty"`
}

type ArtworkSearchResponse = entity.CommonESPaginationOutput[ArtworkSearchPayload]

type ArtworkDetailResponse struct {
	Artwork         ArtworkSearchClearRow   `json:"artwork"`
	Author          *ArtworkAuthor          `json:"author,omitempty"`
	Recommendations []ArtworkSearchClearRow `json:"recommendations"`
}

// TagSuggestRequest 搜尋標籤的 autocomplete；rating 跟搜尋相同（2＝全年齡、3＝R18、空字串＝全部）
type TagSuggestRequest struct {
	Q      string `query:"q"`
	Rating string `query:"rating"`
}

// TagOption 標籤與有這個標籤的作品數
type TagOption struct {
	Value string `json:"value"`
	Count int64  `json:"count"`
}
