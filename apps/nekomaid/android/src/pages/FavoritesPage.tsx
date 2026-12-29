import AddIcon from "@mui/icons-material/Add";
import { Box, Button, Stack, Typography } from "@mui/material";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { CollectionCover } from "@app/components/CollectionCover.tsx";
import { CollectionNameDialog } from "@app/components/CollectionNameDialog.tsx";
import { FavoriteMasonry } from "@app/components/FavoriteMasonry.tsx";
import { StatusMessage } from "@app/components/StatusMessage.tsx";
import { TabBar } from "@app/components/TabBar.tsx";
import {
  type Collection,
  createCollection,
} from "@app/lib/library/collections.ts";
import { database } from "@app/lib/library/database.ts";
import {
  changeLibrary,
  useCollections,
  useFavorites,
} from "@app/lib/library/useLibrary.ts";

function CollectionCard({ id, name, count, cover }: Collection) {
  return (
    <Box
      component={Link}
      sx={{
        color: "inherit",
        flex: "none",
        textDecoration: "none",
        width: 124,
      }}
      to={`/favorites/${id}`}
    >
      <CollectionCover cover={cover} height={92} width={124} />
      <Box sx={{ pt: 0.75, px: 0.25 }}>
        <Typography fontSize={14} fontWeight={700} noWrap>
          {name}
        </Typography>
        <Typography color="text.secondary" fontSize={12}>
          {count} 件
        </Typography>
      </Box>
    </Box>
  );
}

/** 收藏分頁：上面是收藏集，下面是全部收藏 */
export function FavoritesPage() {
  const navigate = useNavigate();
  const collections = useCollections().data;
  const favorites = useFavorites();
  const total = favorites.data?.pages[0].total;
  const [creating, setCreating] = useState(false);

  return (
    <Box
      component="main"
      sx={{
        pb: "var(--tab-bar-height)",
        pt: "calc(20px + var(--safe-top))",
      }}
    >
      <Typography component="h1" fontWeight={900} sx={{ px: 2.5 }} variant="h5">
        收藏
      </Typography>
      <Stack
        alignItems="center"
        direction="row"
        justifyContent="space-between"
        sx={{ pl: 2.5, pr: 1.5, pt: 0.5 }}
      >
        <Typography component="h2" fontSize={16} fontWeight={900}>
          收藏集
        </Typography>
        <Button onClick={() => setCreating(true)} startIcon={<AddIcon />}>
          新增
        </Button>
      </Stack>
      {collections?.length === 0 && (
        <Typography color="text.secondary" fontSize={14} sx={{ px: 2.5 }}>
          新增收藏集，把收藏的作品分類
        </Typography>
      )}
      <Stack
        className="hide-scrollbar"
        direction="row"
        spacing={1.25}
        sx={{ overflowX: "auto", px: 1.5 }}
      >
        {collections?.map((collection) => (
          <CollectionCard key={collection.id} {...collection} />
        ))}
      </Stack>
      <Typography
        component="h2"
        fontSize={16}
        fontWeight={900}
        sx={{ pb: 1.5, pt: 2.5, px: 2.5 }}
      >
        全部收藏{" "}
        {total !== undefined && (
          <Typography color="text.secondary" component="span" fontSize={13}>
            {total.toLocaleString()} 件
          </Typography>
        )}
      </Typography>
      <FavoriteMasonry
        empty={
          <StatusMessage
            actionLabel="去探索"
            description="在作品頁按愛心，或在列表長按作品，就會出現在這裡。"
            onAction={() => navigate("/")}
            title="還沒有收藏"
          />
        }
        favorites={favorites}
      />
      {creating && (
        <CollectionNameDialog
          confirmLabel="新增"
          onClose={() => setCreating(false)}
          onSubmit={(name) =>
            void changeLibrary(createCollection(database, name))
          }
          title="新增收藏集"
        />
      )}
      <TabBar />
    </Box>
  );
}
