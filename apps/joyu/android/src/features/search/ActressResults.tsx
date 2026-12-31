import { useInfiniteQuery } from "@tanstack/react-query";

import { fetchActressSearch } from "@/apis/av/actress_search.ts";
import { useActressTopicFile } from "@/apis/av/actress_topic.ts";

import { LoadMore } from "@app/components/LoadMore.tsx";
import { ActressShelf } from "@app/features/actress/ActressShelf.tsx";
import { actressKey } from "@app/lib/follows.ts";
import { refreshList, refreshQueries } from "@app/lib/refresh.ts";
import {
  actressFilterTexts,
  actressSearchParams,
  type SearchState,
} from "@app/lib/search.ts";

import { ResultsPage } from "./ResultsPage.tsx";

export function ActressResults({ search }: { search: SearchState }) {
  const { topic } = search.actress;
  return topic ? (
    <TopicResults
      file={topic.file}
      key={topic.file}
      keyword={search.keyword}
      label={topic.label}
    />
  ) : (
    <SearchResults search={search} />
  );
}

function SearchResults({ search }: { search: SearchState }) {
  const params = actressSearchParams(search);
  const query = useInfiniteQuery({
    queryKey: ["app/actresses", params],
    queryFn: async ({ pageParam, signal }) =>
      (await fetchActressSearch({ ...params, page: pageParam }, signal)).data,
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.current_page < last.last_page ? last.current_page + 1 : undefined,
  });
  const actresses = query.data?.pages.flatMap((page) => page.data ?? []) ?? [];
  const total = query.data?.pages[0].total;
  return (
    <ResultsPage
      empty={query.isSuccess && actresses.length === 0}
      key={JSON.stringify(params)}
      onRefresh={() =>
        refreshList({ queryKey: ["app/actresses", params], exact: true })
      }
      summary={
        total === undefined
          ? undefined
          : [
              `${total.toLocaleString()} 位女優`,
              ...actressFilterTexts(search.actress),
            ].join("・")
      }
    >
      {actresses.map((actress) => (
        <ActressShelf actress={actress} key={actressKey(actress)} />
      ))}
      <LoadMore query={query} />
    </ResultsPage>
  );
}

/** 主題是每週產生的固定名單，關鍵字直接在名單裡找 */
function TopicResults({
  file,
  label,
  keyword,
}: {
  file: string;
  label: string;
  keyword: string;
}) {
  const query = useActressTopicFile(file);
  const members =
    query.data?.actresses.filter(({ name }) => name.includes(keyword.trim())) ??
    [];
  return (
    <ResultsPage
      empty={query.isSuccess && members.length === 0}
      onRefresh={() =>
        refreshQueries({ queryKey: ["av-actress-topic-file", file] })
      }
      summary={
        query.isSuccess
          ? `${label}・${members.length.toLocaleString()} 位女優`
          : undefined
      }
    >
      {members.map((member) => (
        <ActressShelf actress={member} key={actressKey(member)} />
      ))}
      {!query.isSuccess && (
        <p className="loading">{query.isError ? "載入失敗" : "載入中"}</p>
      )}
    </ResultsPage>
  );
}
