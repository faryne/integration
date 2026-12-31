import { useQuery } from "@tanstack/react-query";
import axios from "axios";

import type { CommonResponse } from "@/apis/interfaces.ts";
import type { AppRelease } from "@/types/appRelease.ts";

/** joyu Android 版的所有正式版本，由新到舊；還沒發佈過時是空的 */
export async function fetchJoyuAppReleases() {
  const response = await axios.get<CommonResponse<AppRelease[]>>(
    `${import.meta.env.VITE_API_BASE}/joyu/app/releases`,
  );
  return response.data.data;
}

export const useJoyuAppReleases = () =>
  useQuery({
    queryKey: ["joyu", "app-releases"],
    queryFn: fetchJoyuAppReleases,
  });
