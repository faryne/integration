import { registerPlugin } from "@capacitor/core";

/** 原生外掛，見 android/app/src/main/java/tw/maid/neko/ImageCachePlugin.java */
export const ImageCache = registerPlugin<{ clear: () => Promise<void> }>(
  "ImageCache",
);
