import { Link as RouterLink } from "react-router-dom";
import { Link, Stack, Typography } from "@mui/material";

import { CopyrightClaimAuthorForm } from "@/components/nekomaid/CopyrightClaimAuthorForm.tsx";
import { NekomaidPageBreadcrumb } from "@/components/nekomaid/NekomaidBreadcrumb.tsx";
import { copyrightClaimPath } from "@/helpers/nekomaidForbidden.ts";
import { useTitle } from "@/helpers/title.tsx";

/**
 * 頁尾的版權申告頁（/copyright-claim/new）：畫師貼自己的個人頁網址，截出站台與畫師 ID，
 * 範圍一律是整個畫師（這功能本來就是給畫師維護自己權利用）。只想下架單一作品走作品頁麵包屑的小旗子
 */
export default function CopyrightClaimNew() {
  useTitle("版權申告");
  return (
    <Stack spacing={2} sx={{ maxWidth: 640, textAlign: "left" }}>
      <NekomaidPageBreadcrumb
        items={[
          { label: "版權申告", to: copyrightClaimPath() },
          { label: "申告整個畫師" },
        ]}
      />
      <Typography component="h1" fontWeight={900} variant="h5">
        版權申告
      </Typography>
      <CopyrightClaimAuthorForm />
      <Link component={RouterLink} to={copyrightClaimPath()}>
        查看申告處理結果
      </Link>
    </Stack>
  );
}
