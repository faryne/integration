import { useInfiniteQuery, useQueries, useQuery } from "@tanstack/react-query";

import {
  fetchAVVideoSearch,
  type VideoSearchRequest,
} from "@/apis/av/video_search.ts";
import { actressRefOf } from "@/helpers/avActressRef.ts";

import type { ActressSummary, Follow } from "@app/lib/follows.ts";
import type { AppVideo } from "@app/lib/video.ts";

type VideoParams = Omit<VideoSearchRequest, "page">;

/** 這位女優的作品條件；同名的人靠 domain＋aid 分開 */
export const worksOf = (
  actress: { name: string } & Partial<ActressSummary>,
): VideoParams => ({
  actress: [actress.name],
  ...(actress.domain &&
    actress.aid !== undefined &&
    actressRefOf({ domain: actress.domain, aid: actress.aid })),
});

const fetchPage = async (params: VideoParams, page: number) =>
  (await fetchAVVideoSearch({ ...params, page })).data;

const videoQuery = (params: VideoParams) => ({
  queryKey: ["app/videos", params],
  queryFn: () => fetchPage(params, 1),
});

/** 只要第一頁（最多 30 部） */
export const useVideos = (params: VideoParams, enabled = true) =>
  useQuery({ ...videoQuery(params), enabled });

/** 往下捲會一直載入的影片 */
export function useInfiniteVideos(params: VideoParams, enabled = true) {
  const query = useInfiniteQuery({
    queryKey: ["app/videos/infinite", params],
    queryFn: ({ pageParam }) => fetchPage(params, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.current_page < last.last_page ? last.current_page + 1 : undefined,
    enabled,
  });
  return {
    ...query,
    videos: query.data?.pages.flatMap((page) => page.data ?? []) ?? [],
    total: query.data?.pages[0].total ?? 0,
  };
}

/** 每位追蹤的女優各查一次；順序跟 follows 相同 */
export function useFollowVideos(
  follows: Follow[],
  params: VideoParams,
  enabled = true,
) {
  return useQueries({
    queries: follows.map((follow) => ({
      ...videoQuery({ ...worksOf(follow), ...params }),
      enabled,
    })),
  });
}

/** 片單存的影片沒有劇照，打開時重新查完整資料；查到之前先顯示手上的 */
export function useFullVideo(video: AppVideo) {
  const query = useVideos(
    { no: video.no, release: "all" },
    video.images === undefined,
  );
  return query.data?.data?.[0] ?? video;
}
