import { useState } from "react";
import { IconButton, Tooltip } from "@mui/material";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";

import { CopyrightClaimDialog } from "@/components/nekomaid/CopyrightClaimDialog.tsx";
import {
  claimScopeLabel,
  type CopyrightClaimTarget,
} from "@/helpers/nekomaidForbidden.ts";

/**
 * 版權申告入口：作品頁麵包屑上畫師名稱、作品名稱旁的小旗子，範圍由入口決定
 * （畫師旁＝整個畫師、作品旁＝只有這件作品）
 */
export function CopyrightClaimIcon(target: CopyrightClaimTarget) {
  const [open, setOpen] = useState(false);
  const title = `版權申告：${claimScopeLabel(target)}`;

  return (
    <>
      <Tooltip title={title}>
        <IconButton
          aria-label={title}
          onClick={() => setOpen(true)}
          size="small"
          sx={{ color: "text.secondary", ml: 0.25, p: 0.25 }}
        >
          <FlagOutlinedIcon sx={{ fontSize: 18 }} />
        </IconButton>
      </Tooltip>
      <CopyrightClaimDialog
        onClose={() => setOpen(false)}
        open={open}
        target={target}
      />
    </>
  );
}
