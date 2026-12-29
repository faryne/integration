import { Capacitor, registerPlugin } from "@capacitor/core";

/** 原生外掛，見 android/app/src/main/java/tw/maid/neko/HapticsPlugin.java */
const Haptics = registerPlugin<{ longPress: () => Promise<void> }>("Haptics");

/** 長按生效時輕震一下；在瀏覽器開發時沒有這個外掛 */
export function vibrateLongPress() {
  if (Capacitor.isNativePlatform()) void Haptics.longPress();
}
