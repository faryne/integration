import CollectionsOutlinedIcon from "@mui/icons-material/CollectionsOutlined";
import DownloadIcon from "@mui/icons-material/Download";
import ImageOutlinedIcon from "@mui/icons-material/ImageOutlined";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { Button, Stack } from "@mui/material";
import { useState } from "react";

import { externalArtworkUrl } from "@/helpers/nekomaid.ts";
import type { NekomaidArtwork } from "@/types/nekomaid.ts";
import { BottomMenu } from "@app/components/BottomMenu.tsx";
import { useSaveArtwork } from "@app/lib/gallery.ts";

/** 作品頁底部固定的按鈕：原始頁、存到手機。多張圖會先問要存這一張還是全部 */
export function ArtworkFooter({
  artwork,
  index,
  refetch,
}: {
  artwork: NekomaidArtwork;
  /** 目前看到第幾張 */
  index: number;
  refetch: () => Promise<NekomaidArtwork | undefined>;
}) {
  const { progress, save } = useSaveArtwork(artwork, refetch);
  const [menuOpen, setMenuOpen] = useState(false);
  const originalUrl = externalArtworkUrl(artwork);
  const total = artwork.photos?.length ?? 0;

  return (
    <>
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
          disabled={!total || Boolean(progress)}
          onClick={() => (total > 1 ? setMenuOpen(true) : void save([0]))}
          startIcon={<DownloadIcon />}
          sx={{ flex: 1.6 }}
          variant="contained"
        >
          {progress || "存到手機"}
        </Button>
      </Stack>
      <BottomMenu
        actions={[
          {
            label: `存這一張（第 ${index + 1} 張）`,
            icon: <ImageOutlinedIcon />,
            onClick: () => void save([index]),
          },
          {
            label: `存全部 ${total} 張`,
            icon: <CollectionsOutlinedIcon />,
            onClick: () => void save([...Array(total).keys()]),
          },
        ]}
        onClose={() => setMenuOpen(false)}
        open={menuOpen}
      />
    </>
  );
}
