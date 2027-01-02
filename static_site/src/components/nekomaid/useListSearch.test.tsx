import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { expect, test } from "vitest";

import { emptySearch, type NekomaidSearchFormValue } from "./searchForm.ts";
import { useListSearch } from "./useListSearch.ts";

function valueAt(url: string) {
  let value: NekomaidSearchFormValue | undefined;
  function Probe() {
    value = useListSearch().value;
    return null;
  }
  renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route element={<Probe />} path="/" />
          <Route element={<Probe />} path="/tools" />
          <Route element={<Probe />} path="/:site/:authorId" />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return value;
}

test("列表網址結尾有沒有斜線，讀到的條件都一樣", () => {
  expect(valueAt("/?tag=cat&rating=2")).toMatchObject({
    rating: "2",
    tags: ["cat"],
  });
  const value = valueAt("/pixiv/1?tag=cat&rating=2");
  expect(value).toMatchObject({ rating: "2", tags: ["cat"] });
  expect(valueAt("/pixiv/1/?tag=cat&rating=2")).toEqual(value);
});

test("不是列表的頁面不讀網址上的條件", () => {
  expect(valueAt("/tools?tag=cat")).toEqual(emptySearch);
});
