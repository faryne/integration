import { Box, CircularProgress, Skeleton, Stack } from "@mui/material";
import { useEffect, useMemo, useRef } from "react";

import type { NekomaidArtwork } from "@/types/nekomaid.ts";
import { ArtworkTile } from "@app/components/ArtworkTile.tsx";
import { splitColumns } from "@app/lib/masonry.ts";
import { artworkKey } from "@app/lib/photo.ts";

const columnSx = { display: "flex", gap: 1.25, px: 1.5 };

export function MasonrySkeleton() {
  return (
    <Box aria-label="載入中" sx={columnSx}>
      {[
        [230, 110, 200],
        [170, 260, 140],
      ].map((heights, column) => (
        <Stack key={column} spacing={2} sx={{ flex: 1 }}>
          {heights.map((height) => (
            <Skeleton
              height={height}
              key={height}
              sx={{ borderRadius: 3.5 }}
              variant="rectangular"
            />
          ))}
        </Stack>
      ))}
    </Box>
  );
}

/** 雙欄瀑布流；捲到接近底部時呼叫 onLoadMore */
export function ArtworkMasonry({
  items,
  canLoadMore,
  loadingMore,
  onLoadMore,
}: {
  items: NekomaidArtwork[];
  canLoadMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
}) {
  const columns = useMemo(() => splitColumns(items), [items]);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !canLoadMore) return;
    // 提早兩個畫面載入；每補一頁就重新觀察，短頁面也會繼續補到填滿
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && onLoadMore(),
      { rootMargin: "0px 0px 1600px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [canLoadMore, items, onLoadMore]);

  return (
    <>
      <Box sx={columnSx}>
        {columns.map((column, index) => (
          <Stack key={index} spacing={2} sx={{ flex: 1, minWidth: 0 }}>
            {column.map((item) => (
              <ArtworkTile item={item} key={artworkKey(item)} />
            ))}
          </Stack>
        ))}
      </Box>
      <Box
        ref={sentinelRef}
        sx={{ display: "grid", height: 72, placeItems: "center" }}
      >
        {loadingMore && <CircularProgress size={28} />}
      </Box>
    </>
  );
}
