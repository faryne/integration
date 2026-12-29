import { Box, Divider, Link, Stack, Typography } from "@mui/material";
import { Link as RouterLink, Outlet } from "react-router-dom";
import "@/styles/common.css";
import { nekomaidPath, nekomaidToolsPath } from "@/helpers/nekomaid.ts";
import { copyrightClaimNewPath } from "@/helpers/nekomaidForbidden.ts";
import { MASCOT_ASSET_CDN_BASE } from "@/helpers/mascotAssets.ts";
import IndependentFooter from "@/components/common/IndependentFooter.tsx";
import {
  AccountMenu,
  VerifyEmailBar,
} from "@/components/nekomaid/account/AccountMenu.tsx";

export function NekomaidLayout() {
  return (
    <Box
      sx={{
        left: "50%",
        marginLeft: "-50vw",
        marginRight: "-50vw",
        marginTop: 0,
        minHeight: "100vh",
        position: "relative",
        right: "50%",
        width: "100vw",
        background: "#fff",
      }}
    >
      <Box
        component="header"
        sx={{
          background:
            "radial-gradient(circle at 10% 0%, rgba(245, 158, 11, 0.26), transparent 32%), radial-gradient(circle at 88% 0%, rgba(14, 165, 233, 0.18), transparent 28%), linear-gradient(110deg, #33251d 0%, #111827 48%, #0f2941 100%)",
          borderBottom: "1px solid rgba(15, 23, 42, 0.16)",
          color: "#f8fafc",
          px: { xs: 2, md: 4 },
          py: { xs: 2, md: 2.5 },
        }}
      >
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          flexWrap="wrap"
          gap={2}
          sx={{ width: "100%" }}
        >
          <Stack
            component={RouterLink}
            to={nekomaidPath()}
            title="難以名狀的抓圖器 — https://neko.maid.tw/"
            direction="row"
            alignItems="center"
            spacing={1.5}
            sx={{
              color: "inherit",
              textDecoration: "none",
              width: "fit-content",
            }}
          >
            <Box
              component="img"
              src={`${MASCOT_ASSET_CDN_BASE}/site-icons/nekomaid-icon.webp`}
              alt=""
              width={42}
              height={42}
              sx={{ borderRadius: 2, flexShrink: 0 }}
            />
            <Box sx={{ minWidth: 0 }}>
              <Typography
                component="p"
                sx={{ fontWeight: 950, lineHeight: 1.1 }}
              >
                難以名狀的抓圖器
              </Typography>
            </Box>
          </Stack>

          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            flexWrap="wrap"
            useFlexGap
          >
            <Link
              component={RouterLink}
              to={nekomaidToolsPath()}
              color="inherit"
              fontSize={14}
              fontWeight={700}
              underline="hover"
            >
              抓圖工具
            </Link>
            <AccountMenu />
          </Stack>
        </Stack>
      </Box>
      <VerifyEmailBar />

      <Box
        component="main"
        sx={{
          background: "#fff",
          borderTop: "1px solid rgba(15, 23, 42, 0.08)",
          px: { xs: 2, md: 4 },
          py: { xs: 3, md: 4 },
        }}
      >
        <Outlet />
      </Box>

      <Box component="footer" sx={{ px: { xs: 2, md: 4 } }}>
        <Divider sx={{ opacity: 0.1 }} />
        <IndependentFooter
          service_name="難以名狀的抓圖器"
          links={[
            { href: nekomaidToolsPath(), label: "抓圖工具", internal: true },
            // 給畫師申告整個帳號停止收錄（作品頁的小旗子則可以只申告單一作品）
            {
              href: copyrightClaimNewPath(),
              label: "版權申告",
              internal: true,
            },
          ]}
        />
      </Box>
    </Box>
  );
}
