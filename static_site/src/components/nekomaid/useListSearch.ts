import { useQueryClient } from "@tanstack/react-query";
import {
  useLocation,
  useMatch,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";

import { nekomaidPath } from "@/helpers/nekomaid.ts";
import {
  emptySearch,
  type NekomaidSearchFormValue,
  searchParamsOf,
  searchValueFromParams,
} from "./searchForm.ts";

/** 作品列表的搜尋條件都在網址上；列表頁與 header 的搜尋框共用讀取與換頁 */
export function useListSearch() {
  const { site, authorId, artworkId } = useParams();
  const { pathname, search: currentSearch } = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // 作品頁、抓圖工具等不是列表：搜尋框是空的，搜尋時回到全站列表
  // 用路由比對，網址結尾多一個斜線也算列表
  const atRoot = Boolean(useMatch(nekomaidPath()));
  const onList = !artworkId && (Boolean(site) || atRoot);
  const routeSite = onList ? site : undefined;
  const routeAuthorId = onList ? authorId : undefined;
  const value = onList ? searchValueFromParams(params, routeSite) : emptySearch;

  const listPath = (next: NekomaidSearchFormValue, cursor = "") => {
    const query = searchParamsOf(next, cursor).toString();
    const base = nekomaidPath(
      [routeSite, routeAuthorId].filter(Boolean).join("/"),
    );
    return query ? `${base}?${query}` : base;
  };

  const search = (next: NekomaidSearchFormValue) => {
    const path = listPath(next);
    // 條件沒變時網址一樣，不會自己重抓
    const currentPath = pathname.replace(/\/+$/, "") || "/";
    if (path === `${currentPath}${currentSearch}`) {
      void queryClient.invalidateQueries({ queryKey: ["nekomaid", "search"] });
    }
    navigate(path);
  };

  return { value, listPath, search };
}
