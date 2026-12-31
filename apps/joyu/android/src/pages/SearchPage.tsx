import "./SearchPage.css";

import { useState } from "react";

import { useDebouncedValue } from "@/helpers/useDebouncedValue.ts";

import { Icon } from "@app/components/Icon.tsx";
import { Tabs } from "@app/components/Tabs.tsx";
import { ActressResults } from "@app/features/search/ActressResults.tsx";
import { FilterSheet } from "@app/features/search/FilterSheet.tsx";
import { VideoResults } from "@app/features/search/VideoResults.tsx";
import {
  hasActressFilters,
  hasVideoFilters,
  updateSearch,
  useSearch,
} from "@app/lib/search.ts";

export function SearchPage() {
  const search = useSearch();
  const { segment, keyword } = search;
  const [filtering, setFiltering] = useState(false);
  // 打字、拉滑桿停下來才查
  const settled = {
    ...search,
    keyword: useDebouncedValue(keyword, 400),
    actress: useDebouncedValue(search.actress, 300),
  };
  const filtered =
    segment === "video"
      ? hasVideoFilters(search.video)
      : hasActressFilters(search.actress);

  return (
    <>
      <header className="search-head">
        <div>
          <label className="search-field">
            <Icon name="search" size={20} />
            <input
              aria-label="搜尋女優或影片"
              enterKeyHint="search"
              onChange={(e) => updateSearch({ keyword: e.target.value })}
              onKeyDown={(e) => {
                // 按下搜尋就收鍵盤
                if (e.key === "Enter") e.currentTarget.blur();
              }}
              placeholder={
                segment === "video" ? "番號、片名或女優" : "女優名字或別名"
              }
              value={keyword}
            />
            {keyword && (
              <button
                aria-label="清除文字"
                onClick={() => updateSearch({ keyword: "" })}
                type="button"
              >
                <Icon name="close" size={18} />
              </button>
            )}
          </label>
          <button
            aria-label="篩選"
            aria-pressed={filtered}
            className="search-filter"
            onClick={() => setFiltering(true)}
            type="button"
          >
            <Icon name="filter" />
          </button>
        </div>
        <Tabs
          onChange={(segment) => updateSearch({ segment })}
          options={[
            { value: "video", label: "影片" },
            { value: "actress", label: "女優" },
          ]}
          value={segment}
        />
      </header>
      {segment === "video" ? (
        <VideoResults search={settled} />
      ) : (
        <ActressResults search={settled} />
      )}
      {filtering && (
        <FilterSheet
          onClose={() => setFiltering(false)}
          // 滑桿要馬上跟著手指動，不能等
          search={{ ...settled, actress: search.actress }}
        />
      )}
    </>
  );
}
