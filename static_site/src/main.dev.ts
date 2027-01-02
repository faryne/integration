import { localNekomaidHosts } from "@/data/nekomaidHosts.ts";

// 本機 dev server 的進入點（由 vite-plugins/nekomaidEntry.ts 換上）：用 nekomaid.localhost 開就是 neko 站，
// 進入點跟正式站相同；其他網域是 main.tsx。
if (localNekomaidHosts.includes(window.location.hostname)) {
  void import("@/main.nekomaid.tsx");
} else {
  void import("@/main.tsx");
}
