import DownloadIcon from "@mui/icons-material/Download";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import SearchIcon from "@mui/icons-material/Search";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import { Box, ButtonBase, Paper } from "@mui/material";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useLocation } from "react-router-dom";

const tabs = [
  { label: "探索", path: "/", Icon: SearchIcon },
  { label: "收藏", path: "/favorites", Icon: FavoriteBorderIcon },
  { label: "抓圖", path: "/retrieve", Icon: DownloadIcon },
  { label: "設定", path: "/settings", Icon: SettingsOutlinedIcon },
];

/** 底部主要分頁；在探索頁再按一次「探索」會回到最上面並重新載入 */
export function TabBar() {
  const { pathname } = useLocation();
  const queryClient = useQueryClient();

  const handleClick = (path: string) => {
    if (path !== pathname) return;
    window.scrollTo({ top: 0 });
    if (path === "/")
      void queryClient.resetQueries({
        queryKey: ["nekomaid", "infinite-search"],
      });
  };

  return (
    <Paper
      aria-label="主要分頁"
      component="nav"
      square
      sx={{
        borderTop: 1,
        borderColor: "divider",
        bottom: 0,
        boxSizing: "border-box",
        display: "flex",
        height: "var(--tab-bar-height)",
        left: 0,
        pb: "var(--safe-bottom)",
        position: "fixed",
        right: 0,
        zIndex: "appBar",
      }}
      elevation={0}
    >
      {tabs.map(({ label, path, Icon }) => {
        const active = path === pathname;
        return (
          <ButtonBase
            aria-current={active ? "page" : undefined}
            component={Link}
            key={path}
            onClick={() => handleClick(path)}
            replace={active}
            sx={{
              color: active ? "primary.main" : "text.secondary",
              flex: 1,
              flexDirection: "column",
              fontSize: 12,
              fontWeight: active ? 700 : 500,
              gap: 0.5,
            }}
            to={path}
          >
            <Box
              sx={{
                bgcolor: active ? "primary.light" : "transparent",
                borderRadius: 4,
                display: "grid",
                height: 32,
                placeItems: "center",
                width: 60,
              }}
            >
              <Icon fontSize="small" />
            </Box>
            {label}
          </ButtonBase>
        );
      })}
    </Paper>
  );
}
