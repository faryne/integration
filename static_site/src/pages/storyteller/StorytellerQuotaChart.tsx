import { useTheme } from "@mui/material/styles";
import { PieChart } from "@mui/x-charts/PieChart";
import { formatBytes } from "@/helpers/formatBytes.ts";
import {
  QUOTA_CHART_SIZE,
  QUOTA_CHART_TOP,
  quotaSliceColor,
} from "@/pages/storyteller/storytellerQuotaBreakdown.ts";
import type { StorytellerProjectUsage } from "@/types/storyteller.ts";

// 額度頁的環圈圖：整圈是帳號目前的總用量，每片是一個專案佔掉的空間。
// 圖表套件不小，所以獨立成檔讓額度頁用 lazy 載入，不拖累工作台首頁的 chunk。
// projects 已由後端依用量由大到小排好；沒有用量的專案不畫。
export default function StorytellerQuotaChart({
  projects,
  otherLabel,
}: {
  projects: StorytellerProjectUsage[];
  otherLabel: string;
}) {
  const { mode } = useTheme().palette;
  const otherBytes = projects
    .slice(QUOTA_CHART_TOP)
    .reduce((sum, project) => sum + project.storage_bytes, 0);
  const data = [
    ...projects.slice(0, QUOTA_CHART_TOP).map((project, index) => ({
      id: project.public_id,
      value: project.storage_bytes,
      label: project.name,
      color: quotaSliceColor(index, mode),
    })),
    {
      id: "other",
      value: otherBytes,
      label: otherLabel,
      color: quotaSliceColor(QUOTA_CHART_TOP, mode),
    },
  ].filter((slice) => slice.value > 0);

  return (
    <PieChart
      hideLegend
      width={QUOTA_CHART_SIZE}
      height={QUOTA_CHART_SIZE}
      margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
      series={[
        {
          data,
          innerRadius: 50,
          outerRadius: 86,
          // 切片之間留一點縫，相鄰顏色才不會糊在一起
          paddingAngle: 2,
          cornerRadius: 3,
          valueFormatter: (slice) => formatBytes(slice.value),
        },
      ]}
    />
  );
}
