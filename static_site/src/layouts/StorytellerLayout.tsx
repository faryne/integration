import { useAuth } from "@/components/auth/AuthContext.ts";
import { PenNameDialog } from "@/components/storyteller/PenNameDialog.tsx";
import { SteamLoomMark } from "@/components/storyteller/SteamLoomMark.tsx";
import { SteamLoomFooter } from "@/components/storyteller/SteamLoomFooter.tsx";
import { StorytellerAppearanceMenu } from "@/components/storyteller/StorytellerAppearanceMenu.tsx";
import { LanguageMenu } from "@/components/common/LanguageMenu.tsx";
import { WelcomeGuideDialog } from "@/components/storyteller/WelcomeGuideDialog.tsx";
import { ReportProvider } from "@/components/storyteller/report/ReportProvider.tsx";
import { useAdminMe, useStorytellerUserProfile } from "@/apis/storyteller.ts";
import { webEditorData } from "@/apis/storyteller/editorData.tsx";
import { StorytellerEditorDataContext } from "@/pages/storyteller/StorytellerEditorDataContext.ts";
import { STORYTELLER_APP_NAME } from "@/data/storyteller.ts";
import { storytellerAppearanceMeta } from "@/data/storytellerTheme.ts";
import {
  createStorytellerTheme,
  storytellerGlobalStyles,
} from "@/data/storytellerMuiTheme.ts";
import {
  StorytellerAppearanceContext,
  getInitialStorytellerAppearance,
  removeLegacyStorytellerAppearancePreferences,
  storytellerAppearanceStorageKey,
} from "@/layouts/storytellerAppearanceMode.tsx";
import {
  StorytellerCreatorOnly,
  StorytellerRoleSwitch,
} from "@/layouts/StorytellerRoleSwitch.tsx";
import { StorytellerWorkspaceRoleProvider } from "@/layouts/StorytellerWorkspaceRoleProvider.tsx";
import {
  StorytellerHeaderContext,
  type StorytellerReaderHeaderContext,
} from "@/layouts/StorytellerHeaderContext.tsx";
import { useWelcomeGuide } from "@/layouts/useWelcomeGuide.ts";
import { isSteamLoomSite, steamloomPath } from "@/helpers/steamloom.ts";
import { storytellerCoverObjectPosition } from "@/helpers/storytellerCover.ts";
import { storytellerUserAvatarSrc } from "@/helpers/storytellerUser.ts";
import { StorytellerNotificationBell } from "@/pages/storyteller/StorytellerNotificationBell.tsx";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import AddIcon from "@mui/icons-material/Add";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";
import AutoStoriesIcon from "@mui/icons-material/AutoStories";
import LocalLibraryOutlinedIcon from "@mui/icons-material/LocalLibraryOutlined";
import LoginIcon from "@mui/icons-material/Login";
import CloseIcon from "@mui/icons-material/Close";
import LogoutIcon from "@mui/icons-material/Logout";
import PersonIcon from "@mui/icons-material/Person";
import SearchIcon from "@mui/icons-material/Search";
import {
  alpha,
  AppBar,
  Avatar,
  Box,
  Button,
  Container,
  Divider,
  GlobalStyles,
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Stack,
  TextField,
  ThemeProvider,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Link as RouterLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";

const workspaceHomePaths = new Set([
  "",
  "projects",
  "projects/new",
  "agent",
  "agent/new",
  "api-keys",
  "usage",
  "pat",
  "oauth",
  "mcp",
  "activity",
  "quota",
  "notifications",
  "blocks",
  "library",
  "bookmarks",
  "profile",
]);

// 固定高度的 WorkspaceChrome 自帶 compact footer；外層再畫一次會藏在殼後，
// 也會留下看不見但仍可被鍵盤聚焦的重複連結。舊版 my/project/* 頁面不在此列。
function usesWorkspaceChrome(pathname: string) {
  if (pathname === steamloomPath("oauth/authorize")) return true;

  const myRoot = steamloomPath("my");
  if (pathname === myRoot) return true;
  if (!pathname.startsWith(`${myRoot}/`)) return false;

  const relativePath = pathname.slice(myRoot.length + 1);
  return (
    workspaceHomePaths.has(relativePath) ||
    relativePath.startsWith("workspace/") ||
    /^agent\/[^/]+\/edit$/.test(relativePath) ||
    /^notifications\/[^/]+$/.test(relativePath)
  );
}

export function StorytellerLayout() {
  const { t } = useTranslation();
  const { user, session, loading, submitting, login, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [accountMenuAnchor, setAccountMenuAnchor] =
    useState<HTMLElement | null>(null);
  // 搜尋圖示點開才展開的輸入框，不佔用常駐 header 空間；送出後導去搜尋頁並收合。
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [quickSearchKeyword, setQuickSearchKeyword] = useState("");
  const [readerHeader, setReaderHeader] =
    useState<StorytellerReaderHeaderContext>();
  const headerContextValue = useMemo(
    () => ({ reader: readerHeader, setReader: setReaderHeader }),
    [readerHeader],
  );

  function submitQuickSearch() {
    const keyword = quickSearchKeyword.trim();
    navigate(
      steamloomPath(
        keyword ? `search?keyword=${encodeURIComponent(keyword)}` : "search",
      ),
    );
    setQuickSearchOpen(false);
    setQuickSearchKeyword("");
  }
  // 三種 appearance 已各自包含明暗與配色；舊版設定由 initializer 一次遷移。
  const [appearance, setAppearance] = useState(getInitialStorytellerAppearance);
  const mode = storytellerAppearanceMeta[appearance].mode;
  const theme = useMemo(() => createStorytellerTheme(appearance), [appearance]);
  // Semantic variables 同步提供給 editor 內不在 MUI tree 裡的原生選單。
  const globalStyles = useMemo(
    () => storytellerGlobalStyles(appearance),
    [appearance],
  );
  useEffect(() => {
    window.localStorage.setItem(storytellerAppearanceStorageKey, appearance);
    removeLegacyStorytellerAppearancePreferences();
    document.documentElement.dataset.storytellerAppearance = appearance;
    document.documentElement.style.colorScheme = mode;
  }, [appearance, mode]);
  // index.html 的 favicon 是所有 Firebase Hosting target 共用的同一份靜態檔案，
  // steamloom.works 要有自己的圖示只能在 runtime 改 <link rel="icon">，跟 helpers/title.tsx
  // 動態改 document.head 是同一招；巢狀模式（faryne.dev/storyteller）維持原本的 faryne icon。
  useEffect(() => {
    if (!isSteamLoomSite()) {
      return;
    }
    let icon = document.head.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!icon) {
      icon = document.createElement("link");
      icon.rel = "icon";
      document.head.appendChild(icon);
    }
    icon.type = "image/svg+xml";
    icon.href = "/steamloom-icon.svg";
  }, []);
  const { data: profile, isLoading: isProfileLoading } =
    useStorytellerUserProfile();
  const displayName =
    session?.user.display_name ?? user?.displayName ?? user?.email ?? t("web.common.user");
  const photoURL = storytellerUserAvatarSrc(
    profile,
    session?.user.photo_url ?? user?.photoURL ?? undefined,
  );
  const showFooter = !usesWorkspaceChrome(location.pathname);

  const showPenNameDialog =
    Boolean(session) && !isProfileLoading && profile && !profile.pen_name;
  // OAuth 授權頁上完成筆名設定時，功能導覽延後到下次進其他頁面（見 useWelcomeGuide）
  const welcomeGuide = useWelcomeGuide(
    location.pathname === steamloomPath("oauth/authorize"),
  );
  const readerHeaderVisible = Boolean(readerHeader?.visible);

  // 有任一平台權限才出現「管理後台」入口（API 仍由後端每次檢查）
  const adminMe = useAdminMe();
  const accountMenuItems = [
    { label: t("web.layout.menu.workspace"), to: steamloomPath("my"), icon: <AutoStoriesIcon /> },
    {
      label: t("web.layout.menu.library"),
      to: steamloomPath("my/library"),
      icon: <LocalLibraryOutlinedIcon />,
    },
    {
      label: t("web.layout.menu.profile"),
      to: steamloomPath("my/profile"),
      icon: <PersonIcon />,
    },
    ...((adminMe.data?.permissions.length ?? 0) > 0
      ? [
          {
            label: t("web.layout.menu.admin"),
            to: steamloomPath("admin"),
            icon: <AdminPanelSettingsIcon />,
          },
        ]
      : []),
  ];

  return (
    <ThemeProvider theme={theme}>
      <GlobalStyles styles={globalStyles} />
      <StorytellerAppearanceContext.Provider
        value={{ appearance, setAppearance }}
      >
        <StorytellerHeaderContext.Provider value={headerContextValue}>
          <ReportProvider>
            <StorytellerEditorDataContext.Provider value={webEditorData}>
              <StorytellerWorkspaceRoleProvider>
              <Stack sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
                <PenNameDialog
                  open={Boolean(showPenNameDialog)}
                  onCompleted={welcomeGuide.onPenNameCompleted}
                />
                <WelcomeGuideDialog
                  open={welcomeGuide.open}
                  onClose={welcomeGuide.close}
                />
                <AppBar
                  position="sticky"
                  color="default"
                  elevation={0}
                  sx={{
                    borderBottom: "1px solid",
                    borderColor: "divider",
                    backgroundColor:
                      "color-mix(in srgb, var(--storyteller-surface-base) 88%, transparent)",
                    backdropFilter: "blur(18px)",
                  }}
                >
                  <Toolbar sx={{ minHeight: { xs: 60, sm: 68 } }}>
                    <Stack
                      direction="row"
                      spacing={1}
                      alignItems="center"
                      sx={{ flex: "1 1 0", minWidth: 0 }}
                    >
                      <Box
                        sx={{
                          color: "primary.main",
                          display: "flex",
                          alignItems: "center",
                        }}
                      >
                        <SteamLoomMark size={24} />
                      </Box>
                      <Typography
                        component={RouterLink}
                        to={steamloomPath()}
                        variant="h6"
                        sx={{
                          color: "inherit",
                          textDecoration: "none",
                          lineHeight: 1,
                          display: readerHeaderVisible
                            ? { xs: "none", md: "block" }
                            : "block",
                        }}
                      >
                        {STORYTELLER_APP_NAME}
                      </Typography>
                      {readerHeaderVisible && (
                        <Typography
                          noWrap
                          fontWeight={800}
                          sx={{
                            display: { xs: "block", md: "none" },
                            minWidth: 0,
                          }}
                        >
                          {readerHeader?.title}
                        </Typography>
                      )}
                      <Stack
                        direction="row"
                        alignItems="center"
                        sx={{
                          display: readerHeaderVisible
                            ? { xs: "none", md: "flex" }
                            : "flex",
                        }}
                      >
                        {quickSearchOpen ? (
                          <Stack
                            component="form"
                            direction="row"
                            alignItems="center"
                            spacing={0.5}
                            onSubmit={(event) => {
                              event.preventDefault();
                              submitQuickSearch();
                            }}
                          >
                            <TextField
                              autoFocus
                              size="small"
                              variant="standard"
                              placeholder={t("web.layout.searchPlaceholder")}
                              value={quickSearchKeyword}
                              onChange={(event) =>
                                setQuickSearchKeyword(event.target.value)
                              }
                              onBlur={() => {
                                if (!quickSearchKeyword.trim()) {
                                  setQuickSearchOpen(false);
                                }
                              }}
                              onKeyDown={(event) => {
                                if (event.key === "Escape") {
                                  setQuickSearchOpen(false);
                                  setQuickSearchKeyword("");
                                }
                              }}
                              sx={{ width: { xs: 120, sm: 200 } }}
                            />
                            <IconButton
                              type="submit"
                              aria-label={t("web.layout.submitSearch")}
                              color="inherit"
                              size="small"
                            >
                              <SearchIcon fontSize="small" />
                            </IconButton>
                            <IconButton
                              aria-label={t("web.layout.closeSearch")}
                              color="inherit"
                              size="small"
                              onClick={() => {
                                setQuickSearchOpen(false);
                                setQuickSearchKeyword("");
                              }}
                            >
                              <CloseIcon fontSize="small" />
                            </IconButton>
                          </Stack>
                        ) : (
                          <Tooltip title={t("web.layout.siteSearch")}>
                            <IconButton
                              aria-label={t("web.layout.siteSearch")}
                              color="inherit"
                              size="small"
                              onClick={() => setQuickSearchOpen(true)}
                            >
                              <SearchIcon />
                            </IconButton>
                          </Tooltip>
                        )}
                        <StorytellerAppearanceMenu />
                        <LanguageMenu />
                      </Stack>
                    </Stack>
                    {readerHeaderVisible && (
                      <Box
                        component="section"
                        aria-label={t("web.layout.readingNow")}
                        sx={[
                          readerHeader?.coverUrl
                            ? (theme) => ({
                                px: 1.5,
                                py: 0.75,
                                border: "1px solid",
                                borderColor: "divider",
                                backgroundImage: `linear-gradient(90deg, ${alpha(theme.palette.background.paper, 0.94)} 0%, ${alpha(theme.palette.background.paper, 0.82)} 55%, ${alpha(theme.palette.background.paper, 0.62)} 100%), url("${readerHeader.coverUrl}")`,
                                backgroundSize: "cover",
                                backgroundPosition:
                                  storytellerCoverObjectPosition(
                                    readerHeader.coverLayout,
                                    readerHeader.coverFocalPoint,
                                  ),
                              })
                            : {},
                          {
                            display: { xs: "none", md: "grid" },
                            gridTemplateColumns: {
                              md: "minmax(0, 1fr)",
                              lg: "minmax(110px, .36fr) minmax(180px, .64fr)",
                              xl: "minmax(110px, .28fr) minmax(210px, .4fr) minmax(0, 1fr)",
                            },
                            alignItems: "center",
                            gap: 2,
                            flex: {
                              md: "0 1 320px",
                              lg: "0 1 500px",
                              xl: "0 1 760px",
                            },
                            minWidth: 0,
                            mx: 2,
                          },
                        ]}
                      >
                        <Typography
                          variant="overline"
                          color="primary.main"
                          noWrap
                          sx={{
                            display: { md: "none", lg: "block" },
                            letterSpacing: "0.1em",
                          }}
                        >
                          {readerHeader?.projectName}
                        </Typography>
                        <Typography variant="body2" fontWeight={800} noWrap>
                          {readerHeader?.title}
                        </Typography>
                        {readerHeader?.summary && (
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            noWrap
                            sx={{ display: { md: "none", xl: "block" } }}
                          >
                            {readerHeader.summary}
                          </Typography>
                        )}
                      </Box>
                    )}
                    <Stack
                      direction="row"
                      alignItems="center"
                      justifyContent="flex-end"
                      sx={{ flex: "1 1 0", minWidth: 0 }}
                    >
                      <StorytellerRoleSwitch />
                      {/* 讀者模式不顯示「建立創作專案」 */}
                      <StorytellerCreatorOnly>
                      <Button
                        component={RouterLink}
                        to={steamloomPath("my/projects/new")}
                        variant="contained"
                        color="primary"
                        startIcon={<AddIcon />}
                        sx={{
                          mr: 1,
                          whiteSpace: "nowrap",
                          display: readerHeaderVisible
                            ? { xs: "none", md: "inline-flex" }
                            : { xs: "none", sm: "inline-flex" },
                        }}
                      >
                        {t("web.layout.createProject")}
                      </Button>
                      <IconButton
                        component={RouterLink}
                        to={steamloomPath("my/projects/new")}
                        color="primary"
                        aria-label={t("web.layout.createProject")}
                        sx={{
                          mr: 1,
                          display: readerHeaderVisible
                            ? "none"
                            : { xs: "inline-flex", sm: "none" },
                        }}
                      >
                        <AddIcon />
                      </IconButton>
                      </StorytellerCreatorOnly>
                      {session ? (
                        <Stack direction="row" spacing={1} alignItems="center">
                          <StorytellerNotificationBell />
                          <Tooltip title={t("web.layout.accountMenu")}>
                            <IconButton
                              onClick={(event) =>
                                setAccountMenuAnchor(event.currentTarget)
                              }
                              aria-label={t("web.layout.accountMenu")}
                              sx={{ borderRadius: 5, pr: 0.5 }}
                            >
                              <Avatar
                                src={photoURL}
                                alt={displayName}
                                sx={{ width: 32, height: 32 }}
                              />
                              <ArrowDropDownIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Menu
                            anchorEl={accountMenuAnchor}
                            open={Boolean(accountMenuAnchor)}
                            onClose={() => setAccountMenuAnchor(null)}
                            anchorOrigin={{
                              vertical: "bottom",
                              horizontal: "right",
                            }}
                            transformOrigin={{
                              vertical: "top",
                              horizontal: "right",
                            }}
                          >
                            <Box sx={{ px: 2, py: 1 }}>
                              <Typography variant="body2" fontWeight={700}>
                                {profile?.pen_name || displayName}
                              </Typography>
                            </Box>
                            <Divider />
                            {accountMenuItems.map((item) => (
                              <MenuItem
                                key={item.to}
                                component={RouterLink}
                                to={item.to}
                                onClick={() => setAccountMenuAnchor(null)}
                              >
                                <ListItemIcon>{item.icon}</ListItemIcon>
                                <ListItemText primary={item.label} />
                              </MenuItem>
                            ))}
                            <Divider />
                            <MenuItem
                              disabled={submitting}
                              onClick={() => {
                                setAccountMenuAnchor(null);
                                void logout();
                              }}
                            >
                              <ListItemIcon>
                                <LogoutIcon fontSize="small" />
                              </ListItemIcon>
                              <ListItemText primary={t("web.layout.logout")} />
                            </MenuItem>
                          </Menu>
                        </Stack>
                      ) : (
                        <Button
                          variant="contained"
                          startIcon={<LoginIcon />}
                          disabled={loading || submitting}
                          onClick={() => void login()}
                        >
                          {t("web.layout.login")}
                        </Button>
                      )}
                    </Stack>
                  </Toolbar>
                </AppBar>
                <Container
                  component="main"
                  maxWidth="xl"
                  sx={{ flex: 1, py: 3 }}
                >
                  <Outlet />
                </Container>
                {showFooter && (
                  <Container maxWidth="xl">
                    <SteamLoomFooter />
                  </Container>
                )}
              </Stack>
              </StorytellerWorkspaceRoleProvider>
            </StorytellerEditorDataContext.Provider>
          </ReportProvider>
        </StorytellerHeaderContext.Provider>
      </StorytellerAppearanceContext.Provider>
    </ThemeProvider>
  );
}
