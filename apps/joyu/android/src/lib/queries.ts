import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { upcomingKey } from "@/apis/av/joyu_me.ts";
import { fetchMyUpcoming } from "@/apis/av/my_upcoming.ts";
import {
  fetchAVVideoSearch,
  type VideoSearchRequest,
} from "@/apis/av/video_search.ts";
import { actressRefOf } from "@/helpers/avActressRef.ts";

import { uniqueVideos } from "@app/lib/calendar.ts";
import type { ActressSummary } from "@app/lib/follows.ts";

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

/** 只要第一頁（最多 30 部） */
export const useVideos = (params: VideoParams, enabled = true) =>
  useQuery({
    queryKey: ["app/videos", params],
    queryFn: () => fetchPage(params, 1),
    enabled,
  });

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

/** 我追蹤的即將發售；日曆要算每天幾部，所以一次抓完整份 */
export const useFollowUpcoming = (uid: string | undefined, enabled: boolean) =>
  useQuery({
    queryKey: [...upcomingKey(uid), "app/all"],
    queryFn: async () => {
      const first = await fetchMyUpcoming(1);
      const rest = await Promise.all(
        Array.from({ length: Math.max(0, first.last_page - 1) }, (_, i) =>
          fetchMyUpcoming(i + 2),
        ),
      );
      return uniqueVideos([first, ...rest].flatMap(({ data }) => data ?? []));
    },
    enabled: Boolean(uid) && enabled,
  });
