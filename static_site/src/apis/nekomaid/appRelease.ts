import { useQuery } from "@tanstack/react-query";
import axios from "axios";

import type { CommonResponse } from "@/apis/interfaces.ts";
import type { NekomaidAppRelease } from "@/types/nekomaidAppRelease.ts";

/** Android 版的最新正式版本；還沒發佈過時是 null */
export async function fetchNekomaidAppRelease() {
  const response = await axios.get<CommonResponse<NekomaidAppRelease>>(
    `${import.meta.env.VITE_API_BASE}/nekomaid/app/latest`,
    { validateStatus: (status) => status === 200 || status === 404 },
  );
  return response.status === 404 ? null : response.data.data;
}

export function useNekomaidAppRelease() {
  return useQuery({
    queryKey: ["nekomaid", "app-release"],
    queryFn: fetchNekomaidAppRelease,
  });
}
