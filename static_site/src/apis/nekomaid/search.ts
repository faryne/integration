import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import axios from "axios";
import type {
  NekomaidAuthorOption,
  NekomaidArtworkDetailResponse,
  NekomaidSearchRequest,
  NekomaidSearchResponse,
  NekomaidTagOption,
} from "@/types/nekomaid.ts";
import type { CommonResponse } from "@/apis/interfaces.ts";

const nekomaidBaseUrl = `${import.meta.env.VITE_API_BASE}/nekomaid`;

function listUrl(input: NekomaidSearchRequest) {
  const segments = [nekomaidBaseUrl];
  if (input.site) {
    segments.push(encodeURIComponent(input.site));
  }
  if (input.authorId) {
    segments.push(encodeURIComponent(input.authorId));
  }
  return segments.join("/");
}

async function fetchNekomaidSearch(input: NekomaidSearchRequest) {
  const response = await axios.get<CommonResponse<NekomaidSearchResponse>>(
    listUrl(input),
    {
      params: {
        q: input.q || undefined,
        tags: input.tags,
        exclude_tags: input.exclude_tags,
        sites: input.sites || undefined,
        rating: input.rating || undefined,
        type: input.type || undefined,
        wallpaper: input.wallpaper || undefined,
        min_width: input.min_width || undefined,
        cursor: input.cursor || undefined,
      },
      // 多個 tag 重複帶同一個參數：tags=a&tags=b
      paramsSerializer: { indexes: null },
    },
  );
  return response.data.data;
}

export function useNekomaidSearch(
  input: NekomaidSearchRequest,
  { enabled = true } = {},
) {
  return useQuery({
    enabled,
    queryKey: ["nekomaid", "search", input],
    queryFn: () => fetchNekomaidSearch(input),
  });
}

export type NekomaidListRequest = Omit<NekomaidSearchRequest, "cursor">;

/** 列表的一頁；loaded_at 是抓到資料的時間（毫秒），用來判斷列表是不是舊的 */
export type NekomaidListPage = NekomaidSearchResponse & { loaded_at: number };

export const nekomaidListKey = (input: NekomaidListRequest) => [
  "nekomaid",
  "infinite-search",
  input,
];

export async function fetchNekomaidListPage(
  input: NekomaidListRequest,
  cursor = "",
): Promise<NekomaidListPage> {
  const page = await fetchNekomaidSearch({ ...input, cursor });
  return { ...page, loaded_at: Date.now() };
}

/** 往下滑自動載入用的搜尋（Android 版）；下一頁的 cursor 由後端給 */
export function useNekomaidInfiniteSearch(
  input: NekomaidListRequest,
  { enabled = true } = {},
) {
  return useInfiniteQuery({
    enabled,
    queryKey: nekomaidListKey(input),
    initialPageParam: "",
    queryFn: ({ pageParam }) => fetchNekomaidListPage(input, pageParam),
    getNextPageParam: (lastPage) =>
      (lastPage.has_next && lastPage.next_cursor) || undefined,
  });
}

/** 作品頁「其他相關作品」的件數；版面需要別的數量時由呼叫端傳入 */
const NEKOMAID_RECOMMENDATION_SIZE = 12;

export function useNekomaidArtworkDetail(
  site?: string,
  authorId?: string,
  artworkId?: string,
  {
    recommendationSize = NEKOMAID_RECOMMENDATION_SIZE,
    recommendationRating = "",
  } = {},
) {
  return useQuery({
    queryKey: [
      "nekomaid",
      "detail",
      site,
      authorId,
      artworkId,
      recommendationSize,
      recommendationRating,
    ],
    // 只有相關作品的分級變了時，先留著同一件作品的資料，畫面不會閃回載入中
    placeholderData: (previous, previousQuery) =>
      [site, authorId, artworkId].every(
        (part, index) => previousQuery?.queryKey[index + 2] === part,
      )
        ? previous
        : undefined,
    enabled: Boolean(site && authorId && artworkId),
    queryFn: async () => {
      const response = await axios.get<
        CommonResponse<NekomaidArtworkDetailResponse>
      >(
        `${nekomaidBaseUrl}/${encodeURIComponent(site!)}/${encodeURIComponent(authorId!)}/${encodeURIComponent(artworkId!)}`,
        {
          params: {
            recommendation_size: recommendationSize,
            recommendation_rating: recommendationRating || undefined,
          },
        },
      );
      return response.data.data;
    },
  });
}

/** 搜尋標籤的 autocomplete；後端有快取，前端也保留 10 分鐘 */
export function useNekomaidTagSuggest(q: string, rating: string) {
  return useQuery({
    queryKey: ["nekomaid", "tag-suggest", q, rating],
    enabled: q !== "",
    staleTime: 600_000,
    queryFn: async () => {
      const response = await axios.get<CommonResponse<NekomaidTagOption[]>>(
        `${nekomaidBaseUrl}/tags/suggest`,
        { params: { q, rating: rating || undefined } },
      );
      return response.data.data;
    },
  });
}

/** 搜尋畫師的 autocomplete */
export function useNekomaidAuthorSuggest(q: string) {
  return useQuery({
    queryKey: ["nekomaid", "author-suggest", q],
    enabled: q !== "",
    staleTime: 600_000,
    queryFn: async () => {
      const response = await axios.get<CommonResponse<NekomaidAuthorOption[]>>(
        `${nekomaidBaseUrl}/authors/suggest`,
        { params: { q } },
      );
      // 後端還沒更新時這個網址是作品列表，不是陣列
      const { data } = response.data;
      return Array.isArray(data) ? data : [];
    },
  });
}
