import AddIcon from "@mui/icons-material/Add";
import {
  Box,
  Button,
  ButtonBase,
  Checkbox,
  Stack,
  Typography,
} from "@mui/material";
import { useState } from "react";

import type { NekomaidArtwork } from "@/types/nekomaid.ts";
import { BottomSheet } from "@app/components/BottomSheet.tsx";
import { CollectionCover } from "@app/components/CollectionCover.tsx";
import { CollectionNameDialog } from "@app/components/CollectionNameDialog.tsx";
import {
  createCollection,
  setInCollection,
} from "@app/lib/library/collections.ts";
import { database } from "@app/lib/library/database.ts";
import {
  closeCollectionSheet,
  useCollectionSheet,
} from "@app/lib/library/favoriteAction.ts";
import { artworkIdOf, removeFavorite } from "@app/lib/library/favorites.ts";
import {
  changeLibrary,
  useCollectionIds,
  useCollections,
} from "@app/lib/library/useLibrary.ts";
import { showSnack } from "@app/lib/snack.ts";

const rowSx = {
  gap: 1.75,
  justifyContent: "flex-start",
  minHeight: 64,
  textAlign: "left",
  width: "100%",
};

/** 選這件收藏要放進哪些收藏集，勾選後馬上存；也在這裡取消收藏 */
function ArtworkCollections({
  artwork,
  open,
}: {
  artwork: NekomaidArtwork;
  open: boolean;
}) {
  const collections = useCollections().data ?? [];
  const selected = useCollectionIds(artwork);
  const [creating, setCreating] = useState(false);
  const id = artworkIdOf(artwork);

  const create = async (name: string) => {
    const collectionId = await createCollection(database, name);
    await setInCollection(database, collectionId, id, true);
  };
  const unfavorite = async () => {
    closeCollectionSheet();
    if (await changeLibrary(removeFavorite(database, id)))
      showSnack("已取消收藏");
  };

  return (
    <>
      <BottomSheet
        description="可以選好幾個，也可以都不選"
        onClose={closeCollectionSheet}
        open={open}
        title="放進收藏集"
      >
        <Box sx={{ mx: -2.5, overflowY: "auto", px: 2.5 }}>
          {collections.map((collection) => {
            const checked = selected.includes(collection.id);
            return (
              <ButtonBase
                aria-checked={checked}
                key={collection.id}
                onClick={() =>
                  void changeLibrary(
                    setInCollection(database, collection.id, id, !checked),
                  )
                }
                role="checkbox"
                sx={{ ...rowSx, borderBottom: 1, borderColor: "divider" }}
              >
                <CollectionCover
                  cover={collection.cover}
                  height={48}
                  width={48}
                />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography fontWeight={500} noWrap>
                    {collection.name}
                  </Typography>
                  <Typography color="text.secondary" fontSize={13}>
                    {collection.count} 件
                  </Typography>
                </Box>
                <Checkbox
                  checked={checked}
                  // 整列就是核取方塊，裡面這個只負責顯示狀態
                  inert
                />
              </ButtonBase>
            );
          })}
          <ButtonBase
            onClick={() => setCreating(true)}
            sx={{
              ...rowSx,
              color: "primary.main",
              fontSize: 16,
              fontWeight: 700,
            }}
          >
            <Box
              sx={{
                bgcolor: "primary.light",
                borderRadius: 3.5,
                display: "grid",
                height: 48,
                placeItems: "center",
                width: 48,
              }}
            >
              <AddIcon />
            </Box>
            新增收藏集
          </ButtonBase>
        </Box>
        <Stack direction="row" spacing={1.25} sx={{ pt: 1.75 }}>
          <Button onClick={() => void unfavorite()} variant="outlined">
            取消收藏
          </Button>
          <Button
            onClick={closeCollectionSheet}
            sx={{ flex: 1 }}
            variant="contained"
          >
            完成
          </Button>
        </Stack>
      </BottomSheet>
      {creating && (
        <CollectionNameDialog
          confirmLabel="新增"
          onClose={() => setCreating(false)}
          onSubmit={(name) => void changeLibrary(create(name))}
          title="新增收藏集"
        />
      )}
    </>
  );
}

/** 全 App 共用一個，由 lib/library/favoriteAction.ts 打開 */
export function CollectionSheet() {
  const { artwork, open } = useCollectionSheet();
  return artwork && <ArtworkCollections artwork={artwork} open={open} />;
}
