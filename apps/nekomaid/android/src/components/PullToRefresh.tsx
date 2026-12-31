import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import { Box, CircularProgress, Stack, Typography } from "@mui/material";
import type { RefObject } from "react";

import { pullThreshold, usePullGesture } from "@app/lib/usePullGesture.ts";

const refreshingHeight = 68;

const timeFormat = new Intl.DateTimeFormat("zh-TW", {
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
  minute: "2-digit",
  month: "2-digit",
});

/** 列表上方的下拉更新；拉開時把列表往下推，顯示目前狀態與上次更新時間 */
export function PullToRefresh({
  targetRef,
  loadedAt,
  refreshing,
  onRefresh,
}: {
  /** 接收手勢的範圍 */
  targetRef: RefObject<HTMLElement | null>;
  /** 列表抓到資料的時間；還沒有資料時不能下拉 */
  loadedAt: number | undefined;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const distance = usePullGesture(
    targetRef,
    loadedAt !== undefined && !refreshing,
    onRefresh,
  );
  const height = refreshing ? refreshingHeight : distance;
  const ready = distance >= pullThreshold;
  const label = refreshing ? "更新中…" : ready ? "放開就更新" : "往下拉更新";

  return (
    <Box
      sx={{
        alignItems: "flex-end",
        display: "flex",
        height,
        justifyContent: "center",
        overflow: "hidden",
        // 跟著手指時不能有動畫，放開後才慢慢收回
        transition: distance ? "none" : "height 200ms ease",
      }}
    >
      {height > 0 && (
        <Stack
          alignItems="center"
          direction="row"
          role="status"
          spacing={1.5}
          sx={{ flex: "none", height: 56, mb: 1.5 }}
        >
          <Box
            sx={{
              bgcolor: "background.paper",
              border: 1,
              borderColor: "divider",
              borderRadius: "50%",
              color: "primary.main",
              display: "grid",
              height: 40,
              placeItems: "center",
              width: 40,
            }}
          >
            {refreshing ? (
              <CircularProgress size={20} thickness={5} />
            ) : (
              <ArrowUpwardIcon
                sx={{
                  fontSize: 22,
                  transform: ready ? "none" : "rotate(180deg)",
                  transition: "transform 150ms ease",
                }}
              />
            )}
          </Box>
          <Box>
            <Typography fontSize={14} fontWeight={700}>
              {label}
            </Typography>
            {loadedAt !== undefined && (
              <Typography color="text.secondary" fontSize={12}>
                上次更新 {timeFormat.format(loadedAt)}
              </Typography>
            )}
          </Box>
        </Stack>
      )}
    </Box>
  );
}
