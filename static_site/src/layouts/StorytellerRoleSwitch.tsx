import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import {
  IconButton,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
} from "@mui/material";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/components/auth/AuthContext.ts";
import { steamloomPath } from "@/helpers/steamloom.ts";
import {
  useStorytellerWorkspaceRole,
  type StorytellerWorkspaceRole,
} from "@/layouts/storytellerWorkspaceRole.tsx";
import {
  roleHasTab,
  roleHomeTab,
  storytellerHomeTabFromPath,
  tabPath,
} from "@/pages/storyteller/homeTabs.ts";

const roleIcons = {
  creator: <EditOutlinedIcon fontSize="small" />,
  reader: <MenuBookOutlinedIcon fontSize="small" />,
};

// 只在創作者模式顯示子元素（例如頂欄的「建立創作專案」）。
export function StorytellerCreatorOnly({ children }: { children: ReactNode }) {
  const { role, resolved } = useStorytellerWorkspaceRole();
  return resolved && role === "creator" ? children : null;
}

// 頂欄的「創作／閱讀」角色切換，所有頁面都在。未登入不顯示。
// 寬螢幕是兩段式切換；手機頂欄放不下，縮成一顆顯示目前角色的按鈕，點了換到另一個。
export function StorytellerRoleSwitch() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const { role, resolved, setRole } = useStorytellerWorkspaceRole();
  const location = useLocation();
  const navigate = useNavigate();
  if (!session || !resolved) return null;

  function change(next: StorytellerWorkspaceRole) {
    if (next === role) return;
    setRole(next);
    // 人在工作台、而且目前分頁在新角色不存在 → 帶到新角色的首頁分頁；
    // 兩邊都有的分頁（通知、我的檔案等）留在原地
    const tab = storytellerHomeTabFromPath(location.pathname);
    if (tab && !roleHasTab(next, tab)) {
      navigate(steamloomPath(`my/${tabPath[roleHomeTab[next]]}`));
    }
  }
  const other = role === "creator" ? "reader" : "creator";

  return (
    <>
      <ToggleButtonGroup
        exclusive
        size="small"
        value={role}
        aria-label={t("web.layout.role.label")}
        onChange={(_, next: StorytellerWorkspaceRole | null) =>
          next && change(next)
        }
        sx={{ mr: 1, display: { xs: "none", sm: "inline-flex" } }}
      >
        {(["creator", "reader"] as const).map((item) => (
          <ToggleButton
            key={item}
            value={item}
            sx={{ gap: 0.75, px: 1.25, py: 0.5, textTransform: "none" }}
          >
            {roleIcons[item]}
            {t(`web.layout.role.${item}`)}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <Tooltip title={t(`web.layout.role.switchTo.${other}`)}>
        <IconButton
          color="primary"
          aria-label={t(`web.layout.role.switchTo.${other}`)}
          onClick={() => change(other)}
          sx={{ mr: 0.5, display: { xs: "inline-flex", sm: "none" } }}
        >
          {roleIcons[role]}
        </IconButton>
      </Tooltip>
    </>
  );
}
