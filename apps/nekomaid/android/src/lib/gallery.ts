import { registerPlugin } from "@capacitor/core";
import { useState } from "react";

import type { NekomaidArtwork } from "@/types/nekomaid.ts";
import { photoFile } from "@app/lib/photo.ts";
import { showSnack } from "@app/lib/snack.ts";

/** 原生外掛，見 android/app/src/main/java/tw/maid/neko/GalleryPlugin.java */
const Gallery = registerPlugin<{
  save: (options: {
    url: string;
    fileName: string;
    mimeType: string;
  }) => Promise<void>;
}>("Gallery");

const errorCode = (error: unknown) => (error as { code?: string }).code;

/** 把作品的原圖（動圖是影片）存到相簿；refetch 用來在簽名網址過期時換新的 */
export function useSaveArtwork(
  artwork: NekomaidArtwork,
  refetch: () => Promise<NekomaidArtwork | undefined>,
) {
  /** 存檔中的進度文字；空字串＝沒有在存 */
  const [progress, setProgress] = useState("");

  const save = async (indexes: number[]) => {
    if (progress) return;
    let current = artwork;
    let saved = 0;
    for (const [order, index] of indexes.entries()) {
      setProgress(
        indexes.length > 1 ? `${order + 1} / ${indexes.length}` : "存檔中",
      );
      try {
        try {
          await Gallery.save(photoFile(current, index));
        } catch (error) {
          if (errorCode(error) !== "HTTP_403") throw error;
          current = (await refetch()) ?? current;
          await Gallery.save(photoFile(current, index));
        }
        saved += 1;
      } catch (error) {
        if (errorCode(error) !== "DENIED") continue;
        setProgress("");
        showSnack("沒有存檔權限，請到系統設定允許存取照片");
        return;
      }
    }
    setProgress("");
    const failed = indexes.length - saved;
    if (!failed)
      showSnack(
        indexes.length > 1 ? `已存到相簿，共 ${saved} 張` : "已存到相簿",
      );
    else
      showSnack(
        saved
          ? `存了 ${saved} 張，${failed} 張沒存成功`
          : "沒存成功，請再試一次",
      );
  };

  return { progress, save };
}
