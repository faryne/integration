import type { NekomaidArtwork } from "@/types/nekomaid.ts";
import { database } from "@app/lib/library/database.ts";
import {
  addFavorite,
  artworkIdOf,
  isFavorite,
  type Favorite,
  newFavorite,
  refreshFavorite,
} from "@app/lib/library/favorites.ts";
import { changeLibrary, reloadLibrary } from "@app/lib/library/useLibrary.ts";
import { showSnack } from "@app/lib/snack.ts";
import { createStore } from "@app/lib/store.ts";

const store = createStore<{ artwork?: NekomaidArtwork; open: boolean }>({
  open: false,
});

/** 正在選收藏集的作品；畫面在 components/CollectionSheet.tsx */
export const useCollectionSheet = store.use;

export const openCollectionSheet = (artwork: NekomaidArtwork) =>
  store.set({ artwork, open: true });

// 保留作品，收合動畫跑完前內容才不會消失
export const closeCollectionSheet = () =>
  store.set({ ...store.get(), open: false });

/** 按愛心或長按卡片：還沒收藏就收藏，已經收藏的改選收藏集 */
export async function pressFavorite(artwork: NekomaidArtwork, authorName = "") {
  const exists = await isFavorite(database, artworkIdOf(artwork)).catch(
    () => false,
  );
  if (exists) return openCollectionSheet(artwork);
  const item = newFavorite(artwork, authorName);
  if (await changeLibrary(addFavorite(database, item)))
    showSnack("已收藏", {
      label: "加入收藏集",
      onClick: () => openCollectionSheet(artwork),
    });
}

/** 打開收藏過的作品時，更新存在手機裡的縮圖與畫師名稱；失敗也沒關係，下次打開再試 */
export async function updateSavedFavorite(item: Favorite) {
  const changed = await refreshFavorite(database, item).catch(() => false);
  if (changed) await reloadLibrary();
}
