import { useParams } from "react-router-dom";
import { Stack, Typography } from "@mui/material";

import { CopyrightClaimList } from "@/components/nekomaid/CopyrightClaimList.tsx";
import { NekomaidPageBreadcrumb } from "@/components/nekomaid/NekomaidBreadcrumb.tsx";
import { copyrightClaimPath } from "@/helpers/nekomaidForbidden.ts";
import { useTitle } from "@/helpers/title.tsx";

/** 版權申告處理結果：/copyright-claim 列出全部，/copyright-claim/:hash 只列同一 IP 送出的申告 */
export default function CopyrightClaimsPage() {
  const { hash = "" } = useParams();
  const pageTitle = hash ? "你送出的申告" : "版權申告處理結果";
  // 網站名稱由 useTitle 依網域自動補上
  useTitle(pageTitle, { path: copyrightClaimPath(hash) });

  return (
    // 限制寬度、靠左（麵包屑位置跟作品頁等其他頁一致）
    <Stack spacing={2} sx={{ maxWidth: 880, textAlign: "left" }}>
      <NekomaidPageBreadcrumb
        items={
          hash
            ? [
                { label: "版權申告", to: copyrightClaimPath() },
                { label: "你送出的申告" },
              ]
            : [{ label: "版權申告" }]
        }
      />
      <Typography component="h1" fontWeight={900} variant="h5">
        {pageTitle}
      </Typography>
      <CopyrightClaimList hash={hash} />
    </Stack>
  );
}
