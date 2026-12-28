import { Network } from "@capacitor/network";

import { useSettings } from "@app/lib/settings.ts";
import { createStore } from "@app/lib/store.ts";

const store = createStore({ cellular: false });

/** App 啟動時呼叫一次，之後持續追蹤是不是用行動網路 */
export async function watchNetwork() {
  await Network.addListener("networkStatusChange", (status) =>
    store.set({ cellular: status.connectionType === "cellular" }),
  );
  const status = await Network.getStatus();
  store.set({ cellular: status.connectionType === "cellular" });
}

/** 現在是否該省流量：正在用行動網路，而且設定有開 */
export function useSavingData() {
  const { cellular } = store.use();
  return useSettings().saveMobileData && cellular;
}
