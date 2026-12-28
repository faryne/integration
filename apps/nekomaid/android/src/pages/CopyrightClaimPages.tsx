import { Stack } from "@mui/material";
import type { ReactNode } from "react";
import { useParams } from "react-router-dom";

import { CopyrightClaimAuthorForm } from "@/components/nekomaid/CopyrightClaimAuthorForm.tsx";
import { CopyrightClaimList } from "@/components/nekomaid/CopyrightClaimList.tsx";
import { SubPageHeader } from "@app/components/SubPageHeader.tsx";

// 路徑、表單與列表都跟網站共用，這裡只換成手機的外框

function ClaimPage({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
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
      <SubPageHeader title={title} />
      {children}
    </Stack>
  );
}

/** 申告整個畫師；單一作品從作品頁的「更多」申告 */
export function CopyrightClaimNewPage() {
  return (
    <ClaimPage title="版權申告">
      <CopyrightClaimAuthorForm />
    </ClaimPage>
  );
}

/** 申告處理結果；網址帶 hash 時只列同一 IP 送出的 */
export function CopyrightClaimsPage() {
  const { hash = "" } = useParams();
  return (
    <ClaimPage title={hash ? "你送出的申告" : "申告處理結果"}>
      <CopyrightClaimList hash={hash} />
    </ClaimPage>
  );
}
