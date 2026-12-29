import FavoriteIcon from "@mui/icons-material/Favorite";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import { IconButton } from "@mui/material";
import { useEffect } from "react";

import type { NekomaidArtwork } from "@/types/nekomaid.ts";
import { database } from "@app/lib/library/database.ts";
import { addFavorite, newFavorite } from "@app/lib/library/favorites.ts";
import { changeLibrary, useIsFavorite } from "@app/lib/library/useLibrary.ts";
import { hideSnackAction, showSnack } from "@app/lib/snack.ts";

/** 作品頁的愛心：按一下就收藏；已經收藏的再按是選收藏集 */
export function FavoriteButton({
  artwork,
  authorName,
  onOpenCollections,
}: {
  artwork: NekomaidArtwork;
  authorName: string;
  onOpenCollections: () => void;
}) {
  const favorite = useIsFavorite(artwork);
  useEffect(() => hideSnackAction, []);

  const add = async () => {
    const item = newFavorite(artwork, authorName);
    if (await changeLibrary(addFavorite(database, item)))
      showSnack("已收藏", { label: "加入收藏集", onClick: onOpenCollections });
  };

  return (
    <IconButton
      aria-label={favorite ? "已收藏，選擇收藏集" : "收藏"}
      color="primary"
      disabled={favorite === undefined}
      onClick={() => (favorite ? onOpenCollections() : void add())}
      sx={{ bgcolor: favorite ? "primary.light" : undefined }}
    >
      {favorite ? <FavoriteIcon /> : <FavoriteBorderIcon />}
    </IconButton>
  );
}
