import FavoriteIcon from "@mui/icons-material/Favorite";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import { IconButton } from "@mui/material";
import { useEffect } from "react";

import type { NekomaidArtwork } from "@/types/nekomaid.ts";
import { database } from "@app/lib/library/database.ts";
import { pressFavorite } from "@app/lib/library/favoriteAction.ts";
import { artworkIdOf, fillAuthorName } from "@app/lib/library/favorites.ts";
import { useIsFavorite } from "@app/lib/library/useLibrary.ts";

/** 作品頁的愛心：按一下就收藏；已經收藏的再按是選收藏集 */
export function FavoriteButton({
  artwork,
  authorName,
}: {
  artwork: NekomaidArtwork;
  authorName: string;
}) {
  const favorite = useIsFavorite(artwork);
  useEffect(() => {
    // 補不上也沒關係，下次打開再試
    if (favorite)
      fillAuthorName(database, artworkIdOf(artwork), authorName).catch(
        () => undefined,
      );
  }, [artwork, authorName, favorite]);

  return (
    <IconButton
      aria-label={favorite ? "已收藏，選擇收藏集" : "收藏"}
      color="primary"
      disabled={favorite === undefined}
      onClick={() => void pressFavorite(artwork, authorName)}
      sx={{ bgcolor: favorite ? "primary.light" : undefined }}
    >
      {favorite ? <FavoriteIcon /> : <FavoriteBorderIcon />}
    </IconButton>
  );
}
