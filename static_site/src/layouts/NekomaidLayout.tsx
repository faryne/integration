import {
  Box,
  Divider,
  GlobalStyles,
  Link,
  Stack,
  ThemeProvider,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { Link as RouterLink, Outlet } from "react-router-dom";
import "@/styles/common.css";
import {
  isNekomaidSite,
  nekomaidPath,
  nekomaidToolsPath,
} from "@/helpers/nekomaid.ts";
import { nekomaidTheme } from "@/components/nekomaid/nekomaidTheme.ts";
import { nekomaidFontUrls } from "@/data/nekomaidFonts.ts";
import { copyrightClaimNewPath } from "@/helpers/nekomaidForbidden.ts";
import { MASCOT_ASSET_CDN_BASE } from "@/helpers/mascotAssets.ts";
import { HeaderSearch } from "@/components/nekomaid/HeaderSearch.tsx";
import { HeaderTools } from "@/components/nekomaid/HeaderTools.tsx";
import IndependentFooter from "@/components/common/IndependentFooter.tsx";
import {
  AccountMenu,
  VerifyEmailBar,
} from "@/components/nekomaid/account/AccountMenu.tsx";

// faryne.dev/nekomaid 維持原本的深色頁首；neko.maid.tw 用跟 App 一致的白色頁首
const plainHeaderSx = {
  background:
    "radial-gradient(circle at 10% 0%, rgba(245, 158, 11, 0.26), transparent 32%), radial-gradient(circle at 88% 0%, rgba(14, 165, 233, 0.18), transparent 28%), linear-gradient(110deg, #33251d 0%, #111827 48%, #0f2941 100%)",
  borderBottom: "1px solid rgba(15, 23, 42, 0.16)",
  color: "#f8fafc",
};
const siteHeaderSx = {
  bgcolor: "background.paper",
  borderBottom: 1,
  borderColor: "divider",
};

/** neko.maid.tw 套用自己的主題；faryne.dev/nekomaid 是主站的一頁，維持預設外觀 */
export function NekomaidLayout() {
  if (!isNekomaidSite()) {
    return <NekomaidFrame />;
  }
  return (
    <ThemeProvider theme={nekomaidTheme}>
      {/* 不加 precedence：加了 React 會等字體樣式載完才顯示整頁 */}
      {nekomaidFontUrls.map((href) => (
        <link href={href} key={href} rel="stylesheet" />
      ))}
      <GlobalStyles
        styles={(theme) => ({
          // 蓋過 index.css 的深色底與跟隨系統的 color-scheme
          html: { colorScheme: "light" },
          body: {
            backgroundColor: theme.palette.background.default,
            color: theme.palette.text.primary,
            fontFamily: theme.typography.fontFamily,
          },
        })}
      />
      <NekomaidFrame themed />
    </ThemeProvider>
  );
}

function NekomaidFrame({ themed = false }: { themed?: boolean }) {
  // 寬畫面把搜尋、App、捐款都放在 header；窄畫面放不下，留在搜尋頁
  const wide = useMediaQuery("(min-width:1200px)", { noSsr: true });
  const integrated = themed && wide;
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
        ...(themed
          ? { bgcolor: "background.default", color: "text.primary" }
          : { background: "#fff" }),
      }}
    >
      <Box
        component="header"
        sx={{
          ...(themed ? siteHeaderSx : plainHeaderSx),
          px: { xs: 2, md: 4 },
          py: { xs: 2, md: integrated ? 2 : 2.5 },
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
              sx={{ borderRadius: themed ? "14px" : 2, flexShrink: 0 }}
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

          {integrated && <HeaderSearch />}

          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            flexWrap="wrap"
            useFlexGap
          >
            {integrated ? (
              <HeaderTools />
            ) : (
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
            )}
            <AccountMenu />
          </Stack>
        </Stack>
      </Box>
      <VerifyEmailBar />

      <Box
        component="main"
        sx={{
          ...(!themed && {
            background: "#fff",
            borderTop: "1px solid rgba(15, 23, 42, 0.08)",
          }),
          px: { xs: 2, md: 4 },
          py: { xs: themed ? 2 : 3, md: 4 },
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
