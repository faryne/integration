import type { ReactNode } from "react";

import { PullToRefresh } from "@app/components/PullToRefresh.tsx";
import { clearSearch } from "@app/lib/search.ts";

/** 搜尋結果的外框：筆數、沒有結果時的提示 */
export function ResultsPage({
  summary,
  empty,
  onRefresh,
  children,
}: {
  summary?: string;
  empty: boolean;
  onRefresh: () => Promise<unknown>;
  children: ReactNode;
}) {
  return (
    <PullToRefresh className="results" onRefresh={onRefresh}>
      {empty ? (
        <div className="empty">
          <p>沒有符合的結果</p>
          <button className="btn btn-line" onClick={clearSearch} type="button">
            清除條件
          </button>
        </div>
      ) : (
        summary && <p className="note">{summary}</p>
      )}
      {children}
    </PullToRefresh>
  );
}
