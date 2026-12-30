import { useEffect } from "react";

import { useInView } from "@app/lib/useInView.ts";

/** 列表最下面：捲到附近就載入下一頁；失敗時改成按鈕，避免一直重試 */
export function LoadMore({
  query,
}: {
  query: {
    hasNextPage: boolean;
    isFetching: boolean;
    isError: boolean;
    fetchNextPage: () => unknown;
    refetch: () => unknown;
  };
}) {
  const [ref, inView] = useInView<HTMLDivElement>(false);
  const { hasNextPage, isFetching, isError, fetchNextPage, refetch } = query;
  useEffect(() => {
    if (inView && hasNextPage && !isFetching && !isError) fetchNextPage();
  }, [inView, hasNextPage, isFetching, isError, fetchNextPage]);

  return (
    <div ref={ref}>
      {isFetching ? (
        <p className="loading">載入中</p>
      ) : (
        isError && (
          <div className="empty">
            <button
              className="btn btn-line"
              onClick={() => (hasNextPage ? fetchNextPage() : refetch())}
              type="button"
            >
              再試一次
            </button>
          </div>
        )
      )}
    </div>
  );
}
