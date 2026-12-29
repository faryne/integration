import { Stack } from "@mui/material";
import { useParams } from "react-router-dom";

import { CopyrightClaimList } from "@/components/nekomaid/CopyrightClaimList.tsx";
import { SubPageHeader } from "@app/components/SubPageHeader.tsx";

/** 從作品頁送出申告後看處理結果；列表跟網站共用，只列同一 IP 送出的 */
export function CopyrightClaimsPage() {
  const { hash = "" } = useParams();
  return (
    <Stack
      component="main"
      spacing={2}
      sx={{
        pb: "calc(24px + var(--safe-bottom))",
        pt: "calc(8px + var(--safe-top))",
        px: 2.5,
      }}
    >
      <SubPageHeader title="你送出的申告" />
      <CopyrightClaimList hash={hash} />
    </Stack>
  );
}
