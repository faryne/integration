import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { useAuth } from "@/components/auth/AuthContext.ts";
import type { CommonResponse } from "@/apis/interfaces.ts";
import type {
  StorytellerLibraryAuthor,
  StorytellerLibraryBookmarkGroup,
  StorytellerLibraryWork,
} from "@/types/storyteller.ts";
import { apiBase, sessionHeaders } from "./shared.ts";

// 讀者工作台（書架）的資料。query key 都掛在 ["storyteller", …] 底下，追蹤／取消追蹤、
// 公開／不公開這些既有 mutation 成功時會整批 invalidate，書架不用另外處理更新。

// 書架「作品」分頁：追蹤中與讀過的作品，一部一列，狀態由後端算好。
export function useStorytellerLibraryWorks() {
  const { session } = useAuth();
  return useQuery({
    queryKey: ["storyteller", "library", "works", session?.user.id],
    enabled: Boolean(session?.encrypt_key),
    queryFn: async () => {
      const response = await axios.get<CommonResponse<StorytellerLibraryWork[]>>(
        `${apiBase}/storyteller/library/works`,
        { headers: sessionHeaders(session!.encrypt_key) },
      );
      return response.data.data ?? [];
    },
  });
}

// 書架「作者」分頁：追蹤中的作者與各自最新一則貼文。
export function useStorytellerLibraryAuthors() {
  const { session } = useAuth();
  return useQuery({
    queryKey: ["storyteller", "library", "authors", session?.user.id],
    enabled: Boolean(session?.encrypt_key),
    queryFn: async () => {
      const response = await axios.get<
        CommonResponse<StorytellerLibraryAuthor[]>
      >(`${apiBase}/storyteller/library/authors`, {
        headers: sessionHeaders(session!.encrypt_key),
      });
      return response.data.data ?? [];
    },
  });
}

// 書籤總覽：帳號所有書籤，依作品分組。query key 放在 "project-bookmarks" 底下，
// 閱讀頁或這一頁刪除書籤時（useDeleteStorytellerStoryBookmark）會一起被 invalidate。
export function useStorytellerLibraryBookmarks() {
  const { session } = useAuth();
  return useQuery({
    queryKey: ["storyteller", "project-bookmarks", "all", session?.user.id],
    enabled: Boolean(session?.encrypt_key),
    queryFn: async () => {
      const response = await axios.get<
        CommonResponse<StorytellerLibraryBookmarkGroup[]>
      >(`${apiBase}/storyteller/bookmarks`, {
        headers: sessionHeaders(session!.encrypt_key),
      });
      return response.data.data ?? [];
    },
  });
}
