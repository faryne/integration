import {
  Capacitor,
  registerPlugin,
  type PluginListenerHandle,
} from "@capacitor/core";
import { useEffect, useRef } from "react";

/** 原生外掛，見 android/app/src/main/java/tw/maid/neko/VolumeKeysPlugin.java */
const VolumeKeys = registerPlugin<{
  setCapturing: (options: { capturing: boolean }) => Promise<void>;
  addListener: (
    event: "pressed",
    listener: (data: { key: "up" | "down" }) => void,
  ) => Promise<PluginListenerHandle>;
}>("VolumeKeys");

/** active 時音量鍵改成翻頁：音量下是下一頁（1），音量上是上一頁（-1） */
export function useVolumeKeys(active: boolean, onTurn: (step: 1 | -1) => void) {
  const latest = useRef(onTurn);
  useEffect(() => {
    latest.current = onTurn;
  });
  useEffect(() => {
    // 在瀏覽器開發時沒有這個外掛
    if (!active || !Capacitor.isNativePlatform()) return;
    const listener = VolumeKeys.addListener("pressed", ({ key }) =>
      latest.current(key === "down" ? 1 : -1),
    );
    void VolumeKeys.setCapturing({ capturing: true });
    return () => {
      void VolumeKeys.setCapturing({ capturing: false });
      void listener.then((handle) => handle.remove());
    };
  }, [active]);
}
