import { Box } from "@mui/material";
import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";

import type { NekomaidArtwork } from "@/types/nekomaid.ts";
import { AnimatedVideo } from "@app/components/AnimatedVideo.tsx";
import { ArtworkGate } from "@app/components/ArtworkGate.tsx";
import { PageOverview } from "@app/components/PageOverview.tsx";
import { PhotoImage } from "@app/components/PhotoImage.tsx";
import { PhotoPager } from "@app/components/PhotoPager.tsx";
import { PlayerBar } from "@app/components/PlayerBar.tsx";
import {
  PageControls,
  ReaderBottomBar,
  ReaderTopBar,
} from "@app/components/ReaderControls.tsx";
import { ZoomableFrame } from "@app/components/ZoomableFrame.tsx";
import { useLoopVideo } from "@app/lib/loopVideo.ts";
import { getPagePosition, setPagePosition } from "@app/lib/pagePosition.ts";
import { isVideoPhoto, photoRatio } from "@app/lib/photo.ts";
import { useSettings } from "@app/lib/settings.ts";
import { useArtwork } from "@app/lib/useArtwork.ts";

function ReaderContent({
  artwork,
  state,
}: {
  artwork: NekomaidArtwork;
  state: ReturnType<typeof useArtwork>;
}) {
  const navigate = useNavigate();
  const { readingMode } = useSettings();
  const { authorName, pageKey, handleImageError } = state;
  const photos = artwork.photos ?? [];
  const title = artwork.title || "未命名作品";
  const video = photos.find(isVideoPhoto);
  const loopVideo = useLoopVideo();
  const [index, setIndex] = useState(() => getPagePosition(pageKey));
  const [seen, setSeen] = useState<ReadonlySet<number>>(new Set());
  const [controlsVisible, setControlsVisible] = useState(true);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const multiple = !video && photos.length > 1;
  const mode = multiple ? readingMode : "horizontal";

  const toggleControls = useCallback(
    () => setControlsVisible((visible) => !visible),
    [],
  );
  const goTo = (next: number) => {
    setIndex(next);
    setPagePosition(pageKey, next);
  };

  return (
    <Box sx={{ height: "100dvh", overflow: "hidden", position: "relative" }}>
      {video ? (
        <ZoomableFrame onTap={toggleControls} sx={{ height: "100%" }}>
          <AnimatedVideo
            control={loopVideo}
            onError={handleImageError}
            photo={video}
            poster={artwork.thumb}
            title={title}
          />
        </ZoomableFrame>
      ) : (
        <PhotoPager
          index={index}
          mode={mode}
          onIndexChange={goTo}
          photos={photos}
          renderPage={(photo, page) => (
            <ZoomableFrame
              key={page}
              onTap={toggleControls}
              sx={
                mode === "horizontal"
                  ? { height: "100%", width: "100%" }
                  : // 直向捲動依原圖比例先留好高度，載入時不會跳動
                    { aspectRatio: photoRatio(photo), width: "100%" }
              }
            >
              <PhotoImage
                alt={`${title} 第 ${page + 1} 張`}
                near={Math.abs(page - index) <= 1}
                onError={handleImageError}
                onLoad={() => setSeen((prev) => new Set(prev).add(page))}
                photo={photo}
              />
            </ZoomableFrame>
          )}
        />
      )}

      {controlsVisible && (
        <>
          <ReaderTopBar
            authorName={authorName}
            onClose={() => navigate(-1)}
            onOverview={multiple ? () => setOverviewOpen(true) : undefined}
            title={title}
          />
          {(video || multiple) && (
            <ReaderBottomBar>
              {video ? (
                <PlayerBar control={loopVideo} />
              ) : (
                <PageControls
                  index={index}
                  onSelect={goTo}
                  photos={photos}
                  seen={seen}
                />
              )}
            </ReaderBottomBar>
          )}
        </>
      )}
      {overviewOpen && (
        <PageOverview
          index={index}
          onClose={() => setOverviewOpen(false)}
          onSelect={(next) => {
            goTo(next);
            setOverviewOpen(false);
          }}
          photos={photos}
          seen={seen}
        />
      )}
    </Box>
  );
}

/** 全螢幕看圖：縮放、翻頁或直向捲動；點一下圖片顯示／隱藏控制列 */
export function ReaderPage() {
  const state = useArtwork();
  return (
    <ArtworkGate state={state}>
      {(artwork) => <ReaderContent artwork={artwork} state={state} />}
    </ArtworkGate>
  );
}
