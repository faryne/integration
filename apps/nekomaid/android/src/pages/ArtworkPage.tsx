import { Box } from "@mui/material";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import type { NekomaidArtwork } from "@/types/nekomaid.ts";
import { AnimatedVideo } from "@app/components/AnimatedVideo.tsx";
import { ArtworkActions } from "@app/components/ArtworkActions.tsx";
import { ArtworkFooter } from "@app/components/ArtworkFooter.tsx";
import { ArtworkGate } from "@app/components/ArtworkGate.tsx";
import { ArtworkHeader, ArtworkMore } from "@app/components/ArtworkInfo.tsx";
import { ArtworkLoading } from "@app/components/ArtworkLoading.tsx";
import { FavoriteButton } from "@app/components/FavoriteButton.tsx";
import { InfoDrawer } from "@app/components/InfoDrawer.tsx";
import { PageOverview } from "@app/components/PageOverview.tsx";
import { PhotoImage } from "@app/components/PhotoImage.tsx";
import { PhotoPager } from "@app/components/PhotoPager.tsx";
import { PlayerBar } from "@app/components/PlayerBar.tsx";
import { useFirstPhoto } from "@app/lib/firstPhoto.ts";
import { useCollectionSheet } from "@app/lib/library/favoriteAction.ts";
import { useLoopVideo } from "@app/lib/loopVideo.ts";
import { getPagePosition, setPagePosition } from "@app/lib/pagePosition.ts";
import { artworkThumb, isVideoPhoto, photoInfo } from "@app/lib/photo.ts";
import { useSettings } from "@app/lib/settings.ts";
import { useArtwork } from "@app/lib/useArtwork.ts";

function ArtworkContent({
  artwork,
  state,
  waiting,
  onFirstPhoto,
}: {
  artwork: NekomaidArtwork;
  state: ReturnType<typeof useArtwork>;
  /** 等待畫面還蓋在上面 */
  waiting: boolean;
  /** 第一張圖載入完成或失敗 */
  onFirstPhoto: () => void;
}) {
  const navigate = useNavigate();
  const { authorName, recommendations, pageKey, handleImageError, refetch } =
    state;
  const photos = artwork.photos ?? [];
  const title = artwork.title || "未命名作品";
  const video = photos.find(isVideoPhoto);
  const loopVideo = useLoopVideo();
  const [index, setIndex] = useState(() =>
    getPagePosition(pageKey, photos.length),
  );
  const { readingMode, volumeKeys } = useSettings();
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const collectionsOpen = useCollectionSheet().open;
  const goTo = (next: number) => {
    setIndex(next);
    setPagePosition(pageKey, next);
  };
  // 動圖看的是影片，其他是目前滑到的那張
  const photo = video ?? photos[index];
  const dimensions = photo && photoInfo(photo).dimensions;
  const labels = [
    photos.length > 1 && `${index + 1} / ${photos.length}`,
    dimensions,
  ].filter(Boolean);
  const handleFirstError = () => {
    handleImageError();
    onFirstPhoto();
  };
  const openReader = () => navigate("read");

  const stage = () => {
    if (video)
      return (
        <AnimatedVideo
          control={loopVideo}
          onError={handleFirstError}
          onLoad={onFirstPhoto}
          photo={video}
          poster={artworkThumb(artwork)}
          title={title}
        />
      );
    return (
      <PhotoPager
        index={index}
        // 作品頁固定左右滑，方向跟全螢幕一致
        mode={readingMode === "rtl" ? "rtl" : "ltr"}
        onIndexChange={goTo}
        photos={photos}
        volumeKeys={
          volumeKeys &&
          // 等第一張圖時不能換頁，否則會等不到那張圖的載入結果
          !waiting &&
          photos.length > 1 &&
          !overviewOpen &&
          !infoOpen &&
          !collectionsOpen
        }
        renderPage={(photo, page) => (
          <Box key={page} onClick={openReader} sx={{ width: "100%" }}>
            <PhotoImage
              alt={`${title} 第 ${page + 1} 張`}
              near={Math.abs(page - index) <= 1}
              onError={page === index ? handleFirstError : handleImageError}
              onLoad={page === index ? onFirstPhoto : undefined}
              photo={photo}
              placeholder={page === 0 ? artworkThumb(artwork) : undefined}
            />
          </Box>
        )}
      />
    );
  };

  const accessory = () => {
    if (video)
      return (
        <Box sx={{ p: 1.5 }}>
          <PlayerBar control={loopVideo} />
        </Box>
      );
    if (labels.length > 0)
      return (
        <Box sx={{ pb: 1.5, pl: 2 }}>
          <Box
            sx={{
              bgcolor: "rgba(23, 17, 14, 0.78)",
              borderRadius: 4,
              color: "#fff",
              display: "inline-flex",
              fontSize: 13,
              fontWeight: 700,
              gap: 1.25,
              px: 1.5,
              py: 0.5,
              "& > :not(:first-of-type)": {
                borderLeft: "1px solid rgba(255, 255, 255, 0.4)",
                pl: 1.25,
              },
            }}
          >
            {labels.map((label) => (
              <span key={String(label)}>{label}</span>
            ))}
          </Box>
        </Box>
      );
    return null;
  };

  return (
    <>
      <InfoDrawer
        accessory={accessory()}
        footer={
          <ArtworkFooter artwork={artwork} index={index} refetch={refetch} />
        }
        header={
          <ArtworkHeader
            action={
              <FavoriteButton artwork={artwork} authorName={authorName} />
            }
            artwork={artwork}
            authorName={authorName}
          />
        }
        onOpenChange={setInfoOpen}
        open={infoOpen}
        stage={stage()}
      >
        <ArtworkMore
          artwork={artwork}
          page={!video && photos.length > 1 ? index + 1 : undefined}
          photo={photo}
          recommendations={recommendations}
        />
      </InfoDrawer>
      <ArtworkActions
        artwork={artwork}
        authorName={authorName}
        onFullscreen={openReader}
        onOverview={
          !video && photos.length > 1 ? () => setOverviewOpen(true) : undefined
        }
      />
      {overviewOpen && (
        <PageOverview
          index={index}
          onClose={() => setOverviewOpen(false)}
          onImageError={handleImageError}
          onSelect={(next) => {
            goTo(next);
            setOverviewOpen(false);
          }}
          photos={photos}
        />
      )}
    </>
  );
}

/** 作品頁：圖片為主，資訊在底部抽屜 */
export function ArtworkPage() {
  const state = useArtwork();
  const location = useLocation();
  const { artwork, blocked, detail, pageKey } = state;
  const { waiting, markReady } = useFirstPhoto(pageKey, artwork);
  const loading = detail.isLoading || (waiting && !blocked);
  return (
    <ArtworkGate
      // 資料與圖片共用同一個等待畫面，中間不會重來
      loading={loading && <ArtworkLoading key={pageKey} />}
      state={state}
    >
      {(artwork) => (
        // 每次換頁都重建，抽屜與張數不沿用上一頁；同一件作品的連結帶了別的張數時也是
        <ArtworkContent
          artwork={artwork}
          key={location.key}
          onFirstPhoto={markReady}
          state={state}
          waiting={waiting}
        />
      )}
    </ArtworkGate>
  );
}
