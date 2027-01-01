import DownloadIcon from "@mui/icons-material/Download";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import PhoneAndroidIcon from "@mui/icons-material/PhoneAndroid";
import { Button, Popover } from "@mui/material";
import { type ReactNode, useId, useState } from "react";
import { Link as RouterLink } from "react-router-dom";

import { nekomaidSurface } from "@/components/nekomaid/nekomaidTheme.ts";
import { nekomaidToolsPath } from "@/helpers/nekomaid.ts";
import { AppPromotionCard } from "./AppPromotion.tsx";
import { PaypalDonateCard } from "./SidebarCards.tsx";

const linkSx = { color: "text.primary", px: 1.75 };

/** header 上的按鈕，按了在下面打開一張卡片 */
function HeaderPopover({
  children,
  icon,
  label,
}: {
  children: ReactNode;
  icon: ReactNode;
  label: string;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const id = useId();
  const open = Boolean(anchor);

  return (
    <>
      <Button
        aria-controls={open ? id : undefined}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={(event) => setAnchor(event.currentTarget)}
        startIcon={icon}
        sx={{ ...linkSx, ...(open && { bgcolor: nekomaidSurface.soft }) }}
      >
        {label}
      </Button>
      <Popover
        anchorEl={anchor}
        anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
        id={id}
        // 點卡片裡的連結換頁時一起關掉
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("a")) setAnchor(null);
        }}
        onClose={() => setAnchor(null)}
        open={open}
        slotProps={{
          paper: {
            "aria-label": label,
            role: "dialog",
            sx: { borderRadius: 2, mt: 1, width: 320 },
          },
        }}
        transformOrigin={{ horizontal: "right", vertical: "top" }}
      >
        {children}
      </Popover>
    </>
  );
}

/** 電腦版 header 右側：下載 App、抓圖工具、捐款箱 */
export function HeaderTools() {
  return (
    <>
      <HeaderPopover icon={<PhoneAndroidIcon />} label="下載 App">
        <AppPromotionCard />
      </HeaderPopover>
      <Button
        component={RouterLink}
        startIcon={<DownloadIcon />}
        sx={linkSx}
        to={nekomaidToolsPath()}
      >
        抓圖工具
      </Button>
      <HeaderPopover icon={<FavoriteBorderIcon />} label="捐款箱">
        <PaypalDonateCard />
      </HeaderPopover>
    </>
  );
}
