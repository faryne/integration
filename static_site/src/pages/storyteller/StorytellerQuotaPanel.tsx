import AutoStoriesIcon from "@mui/icons-material/AutoStories";
import PersonIcon from "@mui/icons-material/Person";
import StorageOutlinedIcon from "@mui/icons-material/StorageOutlined";
import {
  Box,
  CircularProgress,
  LinearProgress,
  Link,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import type { ReactNode } from "react";
import { lazy, Suspense, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";
import { useStorytellerAccountLimits } from "@/apis/storyteller.ts";
import { CustomSnackbar } from "@/components/common/CustomSnackbar.tsx";
import { formatBytes } from "@/helpers/formatBytes.ts";
import { steamloomPath } from "@/helpers/steamloom.ts";
import {
  QUOTA_CHART_SIZE,
  QUOTA_CHART_TOP,
  quotaSliceColor,
} from "@/pages/storyteller/storytellerQuotaBreakdown.ts";

// 圖表套件不小，進到額度頁才載入
const StorytellerQuotaChart = lazy(
  () => import("@/pages/storyteller/StorytellerQuotaChart.tsx"),
);

// 各專案用量明細的欄寬：專案名吃掉剩餘空間，三個數字欄（資產數、佔用空間、佔比）靠右對齊。
const breakdownColumns = {
  xs: "minmax(0, 1fr) 52px 76px 48px",
  sm: "minmax(0, 1fr) 72px 96px 56px",
};

// 一條配額用量：左邊項目名、右邊「用量 / 上限」，下面一條進度條。
// ratio 不給（不設限帳號）就不畫進度條；用到 90% 轉警示色、滿了轉紅色。
function QuotaRow({
  icon,
  label,
  value,
  ratio,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  ratio?: number;
}) {
  const color =
    ratio === undefined || ratio < 0.9
      ? "primary"
      : ratio < 1
        ? "warning"
        : "error";
  return (
    <Stack spacing={0.75}>
      <Stack direction="row" alignItems="center" spacing={1}>
        {icon}
        <Typography sx={{ flex: 1 }}>{label}</Typography>
        <Typography
          variant="body2"
          color={color === "primary" ? "text.secondary" : `${color}.main`}
        >
          {value}
        </Typography>
      </Stack>
      {ratio !== undefined && (
        <LinearProgress
          variant="determinate"
          color={color}
          value={Math.min(100, ratio * 100)}
          sx={{ height: 6, borderRadius: 3 }}
        />
      )}
    </Stack>
  );
}

// 「帳號與安全 › 額度」分頁：帳號配額（專案數、儲存空間、額外筆名）的用量，
// 加上各專案佔了多少空間。資料全部來自 GET /storyteller/limits，跟建立專案、
// 上傳資產預檢是同一份快取，所以那邊一有異動這裡就跟著更新。
export function StorytellerQuotaPanel() {
  const { t, i18n } = useTranslation();
  const { mode } = useTheme().palette;
  const { data: limits, isLoading, isError } = useStorytellerAccountLimits();
  const [errorDismissed, setErrorDismissed] = useState(false);

  // 某個專案佔「帳號目前總用量」的比例（不是佔額度上限的比例）——這一塊要回答的
  // 是「空間都被哪個專案用掉」。不到 1% 的給一位小數，免得明明有用量卻顯示 0%。
  const share = (bytes: number) =>
    limits?.current_storage_bytes ? bytes / limits.current_storage_bytes : 0;
  const formatShare = (value: number) =>
    new Intl.NumberFormat(i18n.language, {
      style: "percent",
      maximumFractionDigits: value > 0 && value < 0.01 ? 1 : 0,
    }).format(value);

  // 不設限帳號不顯示上限數字，也不算比例（不畫進度條）
  const countValue = (current: number, max: number) =>
    limits?.unlimited
      ? t("web.quota.countUnlimited", { current })
      : t("web.quota.count", { current, max });
  const ratio = (current: number, max: number) =>
    limits?.unlimited ? undefined : current / max;

  return (
    <Stack spacing={3}>
      {isLoading ? (
        <Stack alignItems="center" sx={{ py: 4 }}>
          <CircularProgress size={28} />
        </Stack>
      ) : (
        limits && (
          <>
            <Paper variant="outlined" sx={{ borderRadius: 1 }}>
              <Stack sx={{ p: { xs: 2, md: 3 } }} spacing={2.5}>
                <Typography variant="h6">{t("web.quota.title")}</Typography>
                <QuotaRow
                  icon={<AutoStoriesIcon fontSize="small" color="action" />}
                  label={t("web.quota.projects")}
                  value={countValue(limits.current_projects, limits.max_projects)}
                  ratio={ratio(limits.current_projects, limits.max_projects)}
                />
                <QuotaRow
                  icon={<StorageOutlinedIcon fontSize="small" color="action" />}
                  label={t("web.quota.storage")}
                  value={
                    limits.unlimited
                      ? t("web.quota.amountUnlimited", {
                          current: formatBytes(limits.current_storage_bytes),
                        })
                      : t("web.quota.amount", {
                          current: formatBytes(limits.current_storage_bytes),
                          max: formatBytes(limits.max_storage_bytes),
                        })
                  }
                  ratio={ratio(
                    limits.current_storage_bytes,
                    limits.max_storage_bytes,
                  )}
                />
                <QuotaRow
                  icon={<PersonIcon fontSize="small" color="action" />}
                  label={t("web.quota.profiles")}
                  value={countValue(limits.current_profiles, limits.max_profiles)}
                  ratio={ratio(limits.current_profiles, limits.max_profiles)}
                />
              </Stack>
            </Paper>

            {limits.projects.length > 0 && (
              <Paper variant="outlined" sx={{ borderRadius: 1 }}>
                <Stack sx={{ p: { xs: 2, md: 3 } }} spacing={1}>
                  <Typography variant="h6">
                    {t("web.quota.breakdownTitle")}
                  </Typography>
                  <Stack
                    direction={{ xs: "column", md: "row" }}
                    alignItems="center"
                    spacing={{ xs: 2, md: 4 }}
                  >
                    {/* 還沒有任何用量就沒有圓可以畫，只留列表 */}
                    {limits.current_storage_bytes > 0 && (
                      <Box
                        sx={{
                          width: QUOTA_CHART_SIZE,
                          height: QUOTA_CHART_SIZE,
                          flexShrink: 0,
                        }}
                      >
                        <Suspense fallback={null}>
                          <StorytellerQuotaChart
                            projects={limits.projects}
                            otherLabel={t("web.quota.other")}
                          />
                        </Suspense>
                      </Box>
                    )}
                    <Box
                      sx={{
                        flex: 1,
                        width: "100%",
                        display: "grid",
                        gridTemplateColumns: breakdownColumns,
                        columnGap: 2,
                        rowGap: 1.25,
                        alignItems: "center",
                      }}
                    >
                      <Typography variant="caption" color="text.secondary">
                        {t("web.quota.columns.project")}
                      </Typography>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        textAlign="right"
                      >
                        {t("web.quota.columns.assets")}
                      </Typography>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        textAlign="right"
                      >
                        {t("web.quota.columns.storage")}
                      </Typography>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        textAlign="right"
                      >
                        {t("web.quota.columns.share")}
                      </Typography>
                      {limits.projects.map((project, index) => (
                        // 一個專案四格，直接攤平進同一個 grid 才能跟表頭對齊
                        <Box key={project.public_id} sx={{ display: "contents" }}>
                          <Stack
                            direction="row"
                            alignItems="center"
                            spacing={1}
                            sx={{ minWidth: 0 }}
                          >
                            {/* 色點對應圖上的切片；第六名起併在「其他」，用同一個灰 */}
                            <Box
                              sx={{
                                width: 10,
                                height: 10,
                                borderRadius: "50%",
                                flexShrink: 0,
                                bgcolor: quotaSliceColor(
                                  Math.min(index, QUOTA_CHART_TOP),
                                  mode,
                                ),
                              }}
                            />
                            <Link
                              component={RouterLink}
                              to={steamloomPath(
                                `my/workspace/${project.public_id}`,
                              )}
                              underline="hover"
                              noWrap
                            >
                              {project.name}
                            </Link>
                          </Stack>
                          <Typography variant="body2" textAlign="right">
                            {project.asset_count}
                          </Typography>
                          <Typography variant="body2" textAlign="right">
                            {formatBytes(project.storage_bytes)}
                          </Typography>
                          <Typography variant="body2" textAlign="right">
                            {formatShare(share(project.storage_bytes))}
                          </Typography>
                        </Box>
                      ))}
                    </Box>
                  </Stack>
                </Stack>
              </Paper>
            )}
          </>
        )
      )}
      <CustomSnackbar
        open={isError && !errorDismissed}
        message={t("web.quota.errors.load")}
        severity="error"
        onClose={() => setErrorDismissed(true)}
      />
    </Stack>
  );
}
