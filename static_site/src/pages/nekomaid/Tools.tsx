import { Stack, Tab, Tabs, Typography, useMediaQuery } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { Link as RouterLink, useParams } from "react-router-dom";

import { NekomaidPageBreadcrumb } from "@/components/nekomaid/NekomaidBreadcrumb.tsx";
import { AppPanel } from "@/components/nekomaid/tools/AppPanel.tsx";
import { UserscriptPanel } from "@/components/nekomaid/tools/UserscriptPanel.tsx";
import { type NekomaidTool, nekomaidToolsPath } from "@/helpers/nekomaid.ts";
import { useTitle } from "@/helpers/title.tsx";
import { visuallyHidden } from "@/helpers/visuallyHidden.ts";
import { ErrorPage } from "@/pages/ErrorPage.tsx";

const tools = {
  app: { label: "Android App", Panel: AppPanel },
  userscript: { label: "瀏覽器 userscript", Panel: UserscriptPanel },
} satisfies Record<NekomaidTool, unknown>;

const isTool = (value: string): value is NekomaidTool => value in tools;

/** 抓圖工具頁：/tools 依裝置決定先顯示哪個 tab，/tools/app、/tools/userscript 可以直接分享 */
export default function NekomaidToolsPage() {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up("md"), { noSsr: true });
  const { tool = isDesktop ? "userscript" : "app" } = useParams();
  useTitle("抓圖工具", {
    path: nekomaidToolsPath(),
    // 跟後端 service/sns/meta.go 的 nekomaidToolsDescription 同一句
    description:
      "手機用 Android App，電腦用瀏覽器 userscript，在 Pixiv、Niconico 靜畫與 TINAMI 看到喜歡的作品就能直接抓圖。",
  });
  if (!isTool(tool)) return <ErrorPage code={404} />;
  const { Panel } = tools[tool];

  return (
    <Stack spacing={2} sx={{ maxWidth: 1040, textAlign: "left" }}>
      <NekomaidPageBreadcrumb items={[{ label: "抓圖工具" }]} />
      <Typography component="h1" sx={visuallyHidden}>
        抓圖工具
      </Typography>
      <Tabs
        sx={{
          borderBottom: 1,
          borderColor: "divider",
          "& .MuiTabs-indicator": { bgcolor: "#B93A64" },
          "& .Mui-selected.MuiTab-root": { color: "#9C2C52" },
        }}
        value={tool}
        variant={isDesktop ? "standard" : "fullWidth"}
      >
        {Object.entries(tools).map(([value, { label }]) => (
          <Tab
            component={RouterLink}
            key={value}
            label={label}
            replace
            sx={{ fontSize: 16, fontWeight: 700, textTransform: "none" }}
            to={nekomaidToolsPath(value as NekomaidTool)}
            value={value}
          />
        ))}
      </Tabs>
      <Panel />
    </Stack>
  );
}
