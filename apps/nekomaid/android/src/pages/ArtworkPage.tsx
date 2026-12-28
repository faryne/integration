import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import FullscreenIcon from "@mui/icons-material/Fullscreen";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { Box, Button, Stack } from "@mui/material";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { externalArtworkUrl } from "@/helpers/nekomaid.ts";
import type { NekomaidArtwork } from "@/types/nekomaid.ts";
import { AnimatedVideo } from "@app/components/AnimatedVideo.tsx";
import { ArtworkGate } from "@app/components/ArtworkGate.tsx";
import { ArtworkHeader, ArtworkMore } from "@app/components/ArtworkInfo.tsx";
import { InfoDrawer } from "@app/components/InfoDrawer.tsx";
import { PhotoImage } from "@app/components/PhotoImage.tsx";
import { PhotoPager } from "@app/components/PhotoPager.tsx";
import { PlayerBar } from "@app/components/PlayerBar.tsx";
import { StageButton } from "@app/components/StageButton.tsx";
import { useLoopVideo } from "@app/lib/loopVideo.ts";
import { getPagePosition, setPagePosition } from "@app/lib/pagePosition.ts";
import { artworkThumb, isVideoPhoto } from "@app/lib/photo.ts";
import { useSettings } from "@app/lib/settings.ts";
import { useArtwork } from "@app/lib/useArtwork.ts";

function ArtworkContent({
  artwork,
  state,
}: {
  artwork: NekomaidArtwork;
  state: ReturnType<typeof useArtwork>;
}) {
  const navigate = useNavigate();
  const { authorName, recommendations, pageKey, handleImageError } = state;
  const photos = artwork.photos ?? [];
  const title = artwork.title || "未命名作品";
  const video = photos.find(isVideoPhoto);
  const loopVideo = useLoopVideo();
  const [index, setIndex] = useState(() => getPagePosition(pageKey));
  const { readingMode } = useSettings();
  const openReader = () => navigate("read");
  const originalUrl = externalArtworkUrl(artwork);

  const stage = () => {
    if (video)
      return (
        <AnimatedVideo
          control={loopVideo}
          onError={handleImageError}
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
        onIndexChange={(next) => {
          setIndex(next);
          setPagePosition(pageKey, next);
        }}
        photos={photos}
        renderPage={(photo, page) => (
          <Box key={page} onClick={openReader} sx={{ width: "100%" }}>
            <PhotoImage
              alt={`${title} 第 ${page + 1} 張`}
              near={Math.abs(page - index) <= 1}
              onError={handleImageError}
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
    if (photos.length > 1)
      return (
        <Box sx={{ pb: 1.5, pl: 2 }}>
          <Box
            sx={{
              bgcolor: "rgba(23, 17, 14, 0.78)",
              borderRadius: 4,
              color: "#fff",
              display: "inline-block",
              fontSize: 13,
              fontWeight: 700,
              px: 1.5,
              py: 0.5,
            }}
          >
            {index + 1} / {photos.length}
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
          <Stack direction="row" spacing={1.25} sx={{ p: 1.5 }}>
            {originalUrl && (
              <Button
                component="a"
                href={originalUrl}
                rel="noreferrer"
                startIcon={<OpenInNewIcon />}
                sx={{ flex: 1 }}
                target="_blank"
                variant="outlined"
              >
                原始頁
              </Button>
            )}
            <Button
              onClick={openReader}
              startIcon={<FullscreenIcon />}
              sx={{ flex: 1.6 }}
              variant="contained"
            >
              全螢幕看圖
            </Button>
          </Stack>
        }
        header={<ArtworkHeader artwork={artwork} authorName={authorName} />}
        stage={stage()}
      >
        <ArtworkMore artwork={artwork} recommendations={recommendations} />
      </InfoDrawer>
      <Box
        sx={{
          left: 8,
          position: "fixed",
          top: "calc(8px + var(--safe-top))",
          zIndex: 1,
        }}
      >
        <StageButton label="返回" onClick={() => navigate(-1)}>
          <ArrowBackIcon />
        </StageButton>
      </Box>
    </>
  );
}

/** 作品頁：圖片為主，資訊在底部抽屜 */
export function ArtworkPage() {
  const state = useArtwork();
  return (
    <ArtworkGate state={state}>
      {(artwork) => (
        // 從相關作品連到另一件時重建，抽屜與張數不沿用上一件
        <ArtworkContent artwork={artwork} key={state.pageKey} state={state} />
      )}
    </ArtworkGate>
  );
}
