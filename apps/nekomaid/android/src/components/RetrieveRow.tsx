import LinkIcon from "@mui/icons-material/Link";
import { Box, ButtonBase, Typography } from "@mui/material";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { siteLabels } from "@/helpers/nekomaid.ts";
import { retrieveArtwork } from "@app/lib/retrieve.ts";
import type { RetrieveRecord } from "@app/lib/retrieveHistory.ts";
import { useSettings } from "@app/lib/settings.ts";
import { useRetrieveRecord } from "@app/lib/useRetrieveRecord.ts";

const colors = {
  waiting: { bgcolor: "#FCEBC5", color: "#7A4A00" },
  done: { bgcolor: "#DDF0E6", color: "#1F6347" },
  exists: { bgcolor: "#EFE6E2", color: "#5E4A41" },
  failed: { bgcolor: "#FBE3E0", color: "#9B2C2C" },
};

/** 狀態標籤與說明；說明留空時顯示來源站與畫師 */
function describe({ status, message }: RetrieveRecord, slow: boolean) {
  if (slow)
    return {
      label: "還沒完成",
      color: colors.waiting,
      note: "點一下再抓一次",
    };
  switch (status) {
    case "sending":
      return { label: "抓取中", color: colors.waiting, note: "" };
    case "queued":
      return {
        label: "處理中",
        color: colors.waiting,
        note: "通常要等一下，好了會更新",
      };
    case "done":
      return { label: "完成", color: colors.done, note: "" };
    case "exists":
      return { label: "站上已有", color: colors.exists, note: "" };
    case "forbidden":
      return {
        label: "不能抓",
        color: colors.failed,
        note: "這位畫師或作品不開放收錄",
      };
    case "failed":
      return {
        label: "沒抓到",
        color: colors.failed,
        note: `${message ?? "發生錯誤"}，點一下再試`,
      };
  }
}

/** 一筆抓圖紀錄：抓好的點了打開作品，沒抓到的點了重抓 */
export function RetrieveRow({ record }: { record: RetrieveRecord }) {
  const navigate = useNavigate();
  const { showR18 } = useSettings();
  const { slow } = useRetrieveRecord(record);
  const [thumbFailed, setThumbFailed] = useState(false);
  const { site, artworkId, status, path, title, authorName, thumb } = record;
  const { label, color, note } = describe(record, slow);
  const siteLabel = siteLabels[site] ?? site;
  const retryable = slow || status === "failed";
  const openable = Boolean(path) && (status === "done" || status === "exists");
  const showThumb = thumb && !thumbFailed && (showR18 || !record.isR18);

  return (
    <ButtonBase
      disabled={!retryable && !openable}
      onClick={() =>
        retryable ? void retrieveArtwork(site, artworkId) : navigate(path!)
      }
      sx={{
        borderBottom: 1,
        borderColor: "divider",
        gap: 1.5,
        justifyContent: "flex-start",
        py: 1.25,
        textAlign: "left",
        width: "100%",
      }}
    >
      <Box
        sx={{
          bgcolor: "primary.light",
          borderRadius: 3,
          color: "primary.main",
          display: "grid",
          flex: "none",
          height: 56,
          overflow: "hidden",
          placeItems: "center",
          width: 56,
        }}
      >
        {showThumb ? (
          <Box
            alt=""
            component="img"
            onError={() => setThumbFailed(true)}
            src={thumb}
            sx={{ height: 56, objectFit: "cover", width: 56 }}
          />
        ) : (
          <LinkIcon />
        )}
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography fontSize={15} fontWeight={700} noWrap>
          {title ?? `${siteLabel} ${artworkId}`}
        </Typography>
        <Typography color="text.secondary" fontSize={13}>
          {note || [siteLabel, authorName].filter(Boolean).join(" · ")}
        </Typography>
      </Box>
      <Box
        sx={{
          ...color,
          borderRadius: 3,
          flex: "none",
          fontSize: 13,
          fontWeight: 700,
          px: 1.25,
          py: 0.5,
        }}
      >
        {label}
      </Box>
    </ButtonBase>
  );
}
