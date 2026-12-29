import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import DriveFileRenameOutlineIcon from "@mui/icons-material/DriveFileRenameOutline";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import { Box, IconButton } from "@mui/material";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { BottomMenu } from "@app/components/BottomMenu.tsx";
import { CollectionNameDialog } from "@app/components/CollectionNameDialog.tsx";
import { ConfirmDialog } from "@app/components/ConfirmDialog.tsx";
import { FavoriteMasonry } from "@app/components/FavoriteMasonry.tsx";
import { StatusMessage } from "@app/components/StatusMessage.tsx";
import { SubPageHeader } from "@app/components/SubPageHeader.tsx";
import {
  removeCollection,
  renameCollection,
} from "@app/lib/library/collections.ts";
import { database } from "@app/lib/library/database.ts";
import {
  changeLibrary,
  useCollections,
  useFavorites,
} from "@app/lib/library/useLibrary.ts";
import { showSnack } from "@app/lib/snack.ts";

const removeNote = "刪除後，裡面的作品仍留在「全部收藏」";

/** 一個收藏集裡的作品，可以重新命名與刪除 */
export function CollectionPage() {
  const { collectionId = "" } = useParams();
  const navigate = useNavigate();
  const favorites = useFavorites(collectionId);
  const name =
    useCollections().data?.find(({ id }) => id === collectionId)?.name ?? "";
  const total = favorites.data?.pages[0].total;
  const [menuOpen, setMenuOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [removing, setRemoving] = useState(false);

  const remove = async () => {
    navigate(-1);
    if (await changeLibrary(removeCollection(database, collectionId)))
      showSnack(`已刪除「${name}」`);
  };

  return (
    <Box
      component="main"
      sx={{ pb: "var(--safe-bottom)", pt: "calc(12px + var(--safe-top))" }}
    >
      <Box sx={{ pb: 1.5, pl: 2, pr: 0.5 }}>
        <SubPageHeader
          action={
            <IconButton
              aria-label="收藏集選項"
              onClick={() => setMenuOpen(true)}
            >
              <MoreVertIcon />
            </IconButton>
          }
          description={
            total === undefined ? undefined : `${total.toLocaleString()} 件`
          }
          title={name}
        />
      </Box>
      <FavoriteMasonry
        empty={
          <StatusMessage
            actionLabel="看全部收藏"
            description="打開收藏過的作品，再按一次愛心，就能放進這個收藏集。"
            onAction={() => navigate(-1)}
            title="收藏集是空的"
          />
        }
        favorites={favorites}
      />
      <BottomMenu
        actions={[
          {
            label: "重新命名",
            icon: <DriveFileRenameOutlineIcon />,
            onClick: () => setRenaming(true),
          },
          {
            label: "刪除收藏集",
            description: removeNote,
            danger: true,
            icon: <DeleteOutlineIcon />,
            onClick: () => setRemoving(true),
          },
        ]}
        onClose={() => setMenuOpen(false)}
        open={menuOpen}
      />
      {renaming && (
        <CollectionNameDialog
          confirmLabel="儲存"
          initialName={name}
          onClose={() => setRenaming(false)}
          onSubmit={(next) =>
            void changeLibrary(renameCollection(database, collectionId, next))
          }
          title="重新命名"
        />
      )}
      <ConfirmDialog
        confirmLabel="刪除"
        description={`${removeNote}。`}
        onClose={() => setRemoving(false)}
        onConfirm={() => void remove()}
        open={removing}
        title={`刪除「${name}」？`}
      />
    </Box>
  );
}
