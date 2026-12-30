import { useQuery } from "@tanstack/react-query";

import type { Pagination } from "@/apis/interfaces.ts";
import { joyuApi } from "@/apis/av/joyu_me.ts";
import type { Video } from "@/types/av.ts";

// 跟 upcoming.ts 分開：這支要登入（Firebase），Android 版（apps/joyu/android）只共用不用登入的那幾支

/** 即將發售頁「我追蹤的」：符合任一筆追蹤的預約作品 */
export function useMyUpcoming(uid: string | undefined, page: number) {
  return useQuery({
    queryKey: ["joyu/upcoming", uid, page],
    queryFn: () =>
      joyuApi<Pagination<Video[]>>("GET", "/upcoming", { params: { page } }),
    enabled: !!uid,
  });
}
