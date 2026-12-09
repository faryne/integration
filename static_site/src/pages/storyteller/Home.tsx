import AutoStoriesIcon from "@mui/icons-material/AutoStories";
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import {
  Link as RouterLink,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
  useStorytellerAgents,
  useStorytellerProjects,
} from "@/apis/storyteller.ts";
import { useAuth } from "@/components/auth/AuthContext.ts";
import {
  STORYTELLER_AI_ASSISTANT_ENABLED,
  STORYTELLER_APP_NAME,
} from "@/data/storyteller.ts";
import { steamloomPath } from "@/helpers/steamloom.ts";
import { useTitle } from "@/helpers/title.tsx";
import { AgentCards, ProjectCards } from "@/pages/storyteller/HomeCards.tsx";
import {
  HomeMobileNav,
  HomeSidebar,
} from "@/pages/storyteller/HomeSidebar.tsx";
import { useStorytellerWorkspaceRole } from "@/layouts/storytellerWorkspaceRole.tsx";
import {
  isStorytellerHomeTabEnabled,
  roleHasTab,
  roleHomeTab,
  storytellerHomeTabFromPath,
  tabBreadcrumbKey,
  tabPath,
  type StorytellerHomeTab,
} from "@/pages/storyteller/homeTabs.ts";
import { StorytellerAgentUsagePanel } from "@/pages/storyteller/AgentUsagePanel.tsx";
import { StorytellerAuthorBlocksPanel } from "@/pages/storyteller/AuthorBlocksPanel.tsx";
import { StorytellerApiKeyPanel } from "@/pages/storyteller/ApiKeyManagement.tsx";
import { StorytellerMcpPanel } from "@/pages/storyteller/McpPanel.tsx";
import { StorytellerNotificationsPanel } from "@/pages/storyteller/Notifications.tsx";
import { StorytellerOAuthGrantPanel } from "@/pages/storyteller/OAuthGrantPanel.tsx";
import { StorytellerPersonalAccessTokenPanel } from "@/pages/storyteller/PersonalAccessTokenPanel.tsx";
import { StorytellerBookmarksPanel } from "@/pages/storyteller/StorytellerBookmarksPanel.tsx";
import { StorytellerLibraryPanel } from "@/pages/storyteller/StorytellerLibraryPanel.tsx";
import { StorytellerQuotaPanel } from "@/pages/storyteller/StorytellerQuotaPanel.tsx";
import { StorytellerAccountActivityPanel } from "@/pages/storyteller/StorytellerAccountActivityPanel.tsx";
import { StorytellerProfileContent } from "@/pages/storyteller/Profile.tsx";
import { StorytellerLoading } from "@/pages/storyteller/StorytellerShell.tsx";
import StorytellerNewAgent from "@/pages/storyteller/NewAgent.tsx";
import StorytellerNewProject from "@/pages/storyteller/NewProject.tsx";
import { loadStorytellerProjectWorkspace } from "@/pages/storyteller/storytellerRoutePreload.ts";
import {
  EditorBleedContainer,
  WorkspaceBleedContainer,
  WorkspaceCentered,
  WorkspaceChrome,
} from "@/pages/storyteller/WorkspaceChrome.tsx";

export default function StorytellerHome() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const params = useParams();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const { session, loading, login, submitting } = useAuth();
  const { data: projects = [], isLoading: projectsLoading } =
    useStorytellerProjects();
  const { data: agents = [], isLoading: agentsLoading } =
    useStorytellerAgents();

  useEffect(() => {
    if (!session || projectsLoading || projects.length === 0) return;
    // 首頁穩定後預載最常用的下一頁；使用者點卡片時不必才開始下載大型工作台 chunk。
    const timer = window.setTimeout(
      () => void loadStorytellerProjectWorkspace(),
      250,
    );
    return () => window.clearTimeout(timer);
  }, [projects.length, projectsLoading, session]);

  // 建立專案／Skill 的表單路由跟列表頁共用同一個帳號工作台外殼——判斷方式
  // 比照 ProjectWorkspacePreview 的 routeEditorType：路徑本身就決定了要不要在
  // 右欄顯示表單，不用等資料載入完成才知道。編輯專案已經搬到
  // my/workspace/:id/edit（見 ProjectWorkspacePreview.tsx），這裡只剩「建立」。
  const isProjectFormRoute = location.pathname.endsWith("/projects/new");
  const isAgentFormRoute =
    location.pathname.endsWith("/agent/new") ||
    (location.pathname.includes("/agent/") &&
      location.pathname.endsWith("/edit"));
  const showBleedEditor = isProjectFormRoute || isAgentFormRoute;

  const { role, resolved, setRole } = useStorytellerWorkspaceRole();
  // /my 本身沒有對應的分頁（pathTab 為 null），下面會依角色轉到該角色的首頁分頁
  const pathTab = storytellerHomeTabFromPath(location.pathname);
  const activeTab: StorytellerHomeTab = pathTab ?? roleHomeTab[role];
  // 網址優先於角色：直接開了不屬於目前角色的分頁（通知連結、舊書籤、別人貼的網址），
  // 就把角色切過去，而不是把人轉走——這樣既有連結一條都不會壞
  const roleMismatch =
    Boolean(session) && resolved && pathTab !== null && !roleHasTab(role, pathTab);
  useEffect(() => {
    if (roleMismatch) setRole(role === "creator" ? "reader" : "creator");
  }, [roleMismatch, role, setRole]);

  const homeTitle = isProjectFormRoute
    ? `${t("web.common.create")} ${STORYTELLER_APP_NAME} ${t("web.home.tabs.project")}`
    : isAgentFormRoute
      ? `${params.agentId ? t("web.common.edit") : t("web.common.create")} ${STORYTELLER_APP_NAME} Skill`
      : activeTab === "library" ||
          activeTab === "bookmarks" ||
          activeTab === "profile" ||
          activeTab === "activity" ||
          activeTab === "quota" ||
          activeTab === "notifications" ||
          activeTab === "blocks"
        ? `${STORYTELLER_APP_NAME} ${t(tabBreadcrumbKey[activeTab])}`
        : `${STORYTELLER_APP_NAME} ${t("web.home.workspace")}`;
  useTitle(homeTitle, {
    path: location.pathname,
    robots: "noindex, nofollow",
  });

  function selectTab(tab: StorytellerHomeTab) {
    navigate(steamloomPath(`my/${tabPath[tab]}`));
  }

  function closeEmbeddedForm() {
    navigate(steamloomPath(isProjectFormRoute ? "my/projects" : "my/agent"));
  }

  // AI 助理停用時，Skill／金鑰管理／用量報表的舊網址與書籤一律轉回創作專案
  if (
    !isStorytellerHomeTabEnabled(activeTab) ||
    (isAgentFormRoute && !STORYTELLER_AI_ASSISTANT_ENABLED)
  ) {
    return <Navigate to={steamloomPath("my/projects")} replace />;
  }

  if (loading) {
    return (
      <WorkspaceChrome
        title={t("web.home.workspace")}
        titleDropdown={false}
        showHomeCrumb={false}
      >
        <WorkspaceCentered>
          <CircularProgress size={24} />
          <Typography color="text.secondary">{t("web.home.checkingLogin")}</Typography>
        </WorkspaceCentered>
      </WorkspaceChrome>
    );
  }
  if (!session) {
    return (
      <WorkspaceChrome
        title={t("web.home.workspace")}
        titleDropdown={false}
        showHomeCrumb={false}
      >
        <WorkspaceCentered>
          <AutoStoriesIcon color="primary" />
          <Box>
            <Typography fontWeight={900}>{t("web.home.loginRequired")}</Typography>
            <Typography variant="body2" color="text.secondary">
              {t("web.home.loginDescription")}
            </Typography>
          </Box>
          <Button variant="contained" onClick={() => void login()}>
            {submitting ? t("web.home.loggingIn") : t("web.home.googleLogin")}
          </Button>
        </WorkspaceCentered>
      </WorkspaceChrome>
    );
  }

  // /my 本身：角色確定後才轉，避免先落到創作專案再跳去書架
  if (pathTab === null && resolved) {
    return (
      <Navigate to={steamloomPath(`my/${tabPath[roleHomeTab[role]]}`)} replace />
    );
  }

  return (
    <WorkspaceChrome
      title={t("web.home.workspace")}
      titleDropdown={false}
      showHomeCrumb={false}
      trail={[t(tabBreadcrumbKey[activeTab])]}
      action={
        activeTab !== "library" &&
        activeTab !== "bookmarks" &&
        activeTab !== "profile" &&
        activeTab !== "activity" &&
        activeTab !== "quota" &&
        activeTab !== "notifications" &&
        activeTab !== "blocks" &&
        !projectsLoading &&
        !agentsLoading && (
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Chip size="small" label={t("web.home.projectCount", { count: projects.length })} />
            {STORYTELLER_AI_ASSISTANT_ENABLED && (
              <Chip size="small" label={t("web.home.skillCount", { count: agents.length })} />
            )}
          </Stack>
        )
      }
    >
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "260px minmax(0, 1fr)" },
          flex: 1,
          minHeight: 0,
          bgcolor: "background.default",
        }}
      >
        {!isMobile && (
          <Box
            sx={{
              borderRight: 1,
              borderColor: "divider",
              bgcolor: "background.paper",
              minHeight: 0,
              overflow: "hidden",
            }}
          >
            <HomeSidebar activeTab={activeTab} onSelect={selectTab} />
          </Box>
        )}
        <Box sx={{ minWidth: 0, overflow: "auto" }}>
          {isMobile && (
            <HomeMobileNav activeTab={activeTab} onSelect={selectTab} />
          )}
          {showBleedEditor ? (
            <EditorBleedContainer onBack={closeEmbeddedForm}>
              {isProjectFormRoute ? (
                <StorytellerNewProject embedded />
              ) : (
                <StorytellerNewAgent embedded />
              )}
            </EditorBleedContainer>
          ) : (
            <WorkspaceBleedContainer>
              <Stack spacing={2}>
                {activeTab === "project" || activeTab === "agent" ? (
                  <Stack
                    direction={{ xs: "column", sm: "row" }}
                    spacing={1.5}
                    justifyContent="space-between"
                    alignItems={{ xs: "stretch", sm: "center" }}
                  >
                    <Typography variant="h6" fontWeight={800}>
                      {activeTab === "project"
                        ? t("web.home.recentProjects")
                        : t("web.home.availableSkills")}
                    </Typography>
                    <Button
                      component={RouterLink}
                      to={steamloomPath(
                        activeTab === "project"
                          ? "my/projects/new"
                          : "my/agent/new",
                      )}
                      variant="contained"
                    >
                      {activeTab === "project" ? t("web.home.createProject") : t("web.home.createSkill")}
                    </Button>
                  </Stack>
                ) : null}
                {activeTab === "project" && projectsLoading ? (
                  <StorytellerLoading label={t("web.home.loadingProjects")} />
                ) : activeTab === "project" ? (
                  <ProjectCards projects={projects} />
                ) : activeTab === "agent" && agentsLoading ? (
                  <StorytellerLoading label={t("web.home.loadingSkills")} />
                ) : activeTab === "agent" ? (
                  <AgentCards agents={agents} />
                ) : activeTab === "apikey" ? (
                  <StorytellerApiKeyPanel />
                ) : activeTab === "usage" ? (
                  <StorytellerAgentUsagePanel />
                ) : activeTab === "activity" ? (
                  <StorytellerAccountActivityPanel />
                ) : activeTab === "quota" ? (
                  <StorytellerQuotaPanel />
                ) : activeTab === "notifications" ? (
                  <StorytellerNotificationsPanel />
                ) : activeTab === "blocks" ? (
                  <StorytellerAuthorBlocksPanel />
                ) : activeTab === "library" ? (
                  <StorytellerLibraryPanel />
                ) : activeTab === "bookmarks" ? (
                  <StorytellerBookmarksPanel />
                ) : activeTab === "profile" ? (
                  <StorytellerProfileContent />
                ) : activeTab === "pat" ? (
                  <StorytellerPersonalAccessTokenPanel />
                ) : activeTab === "oauth" ? (
                  <StorytellerOAuthGrantPanel />
                ) : (
                  <StorytellerMcpPanel />
                )}
              </Stack>
            </WorkspaceBleedContainer>
          )}
        </Box>
      </Box>
    </WorkspaceChrome>
  );
}
