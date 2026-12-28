import { Box, CircularProgress } from "@mui/material";
import { useState } from "react";

import type { NekomaidPhoto } from "@/types/nekomaid.ts";

/** 原圖；near 是目前或前後一張才載入，載入前先顯示縮圖或轉圈 */
export function PhotoImage({
  photo,
  alt,
  near,
  placeholder,
  onError,
  onLoad,
}: {
  photo: NekomaidPhoto;
  alt: string;
  near: boolean;
  placeholder?: string;
  onError: () => void;
  onLoad?: () => void;
}) {
  const [loaded, setLoaded] = useState(false);
  // 載入過就留著，來回翻頁不用重載
  const [requested, setRequested] = useState(near);
  if (near && !requested) setRequested(true);

  const imageSx = {
    height: "100%",
    inset: 0,
    objectFit: "contain",
    position: "absolute",
    width: "100%",
  } as const;

  return (
    <Box
      sx={{
        color: "#fff",
        display: "grid",
        height: "100%",
        placeItems: "center",
        position: "relative",
        width: "100%",
      }}
    >
      {!loaded && placeholder && (
        <Box alt="" component="img" src={placeholder} sx={imageSx} />
      )}
      {!loaded && requested && (
        <CircularProgress color="inherit" size={32} sx={{ zIndex: 1 }} />
      )}
      {requested && (
        <Box
          alt={alt}
          component="img"
          decoding="async"
          onError={onError}
          onLoad={() => {
            setLoaded(true);
            onLoad?.();
          }}
          src={photo.url}
          sx={{ ...imageSx, opacity: loaded ? 1 : 0 }}
        />
      )}
    </Box>
  );
}
