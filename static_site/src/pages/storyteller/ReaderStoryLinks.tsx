import { Link } from "@mui/material";
import type { ReactNode } from "react";
import { Link as RouterLink } from "react-router-dom";
import { readerStoryPath } from "@/helpers/storytellerReaderPaths.ts";
import { StorytellerStoryLinkContext } from "@/pages/storyteller/storytellerLoreLinkContext.ts";

// 閱讀頁的故事連結（steamloom-story://）：連到讀者看得到的故事就換成站內連結、直接切到那篇；
// 不在清單裡（未公開、已刪除、或其實是冊）回 null，由 StorytellerWysiwygMarkdown 退回純文字。
// 外觀跟設定連結一致（次要色＋點狀底線），讓讀者一眼分得出是站內連結。
export function ReaderStoryLinkProvider({
  storyIds,
  basePath,
  children,
}: {
  storyIds: ReadonlySet<string>;
  basePath: string;
  children: ReactNode;
}) {
  const renderStoryLink = (storyId: string, text: ReactNode) =>
    storyIds.has(storyId) ? (
      <Link
        component={RouterLink}
        to={readerStoryPath(basePath, storyId)}
        color="secondary"
        sx={{ textDecorationStyle: "dotted", textUnderlineOffset: "0.2em" }}
      >
        {text}
      </Link>
    ) : null;
  return (
    <StorytellerStoryLinkContext.Provider value={renderStoryLink}>
      {children}
    </StorytellerStoryLinkContext.Provider>
  );
}
