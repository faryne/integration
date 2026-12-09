import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useStorytellerProjects } from "@/apis/storyteller.ts";
import { useAuth } from "@/components/auth/AuthContext.ts";
import {
  readStoredWorkspaceRole,
  storeWorkspaceRole,
  StorytellerWorkspaceRoleContext,
  type StorytellerWorkspaceRole,
} from "@/layouts/storytellerWorkspaceRole.tsx";

// 決定目前的工作台角色並提供給頂欄與工作台：
//   1. 本機有這個帳號的紀錄 → 用紀錄
//   2. 沒有紀錄 → 帳號底下有專案是創作者，沒有就是讀者；算出來後寫進本機，
//      之後換頁就不用再為了判斷角色去撈專案列表
//   3. 未登入 → 一律當創作者（沿用原本的介面，切換開關不顯示）
export function StorytellerWorkspaceRoleProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { session } = useAuth();
  const userId = session?.user.id;
  // setRole 寫的是 localStorage，不會觸發重繪，用這個計數器讓畫面跟著更新
  const [, setVersion] = useState(0);
  const stored = readStoredWorkspaceRole(userId);
  const { data: projects } = useStorytellerProjects(
    userId !== undefined && stored === null,
  );
  const derived: StorytellerWorkspaceRole | null = projects
    ? projects.length > 0
      ? "creator"
      : "reader"
    : null;

  useEffect(() => {
    if (userId !== undefined && stored === null && derived) {
      storeWorkspaceRole(userId, derived);
    }
  }, [userId, stored, derived]);

  const setRole = useCallback(
    (role: StorytellerWorkspaceRole) => {
      if (userId === undefined) return;
      storeWorkspaceRole(userId, role);
      setVersion((version) => version + 1);
    },
    [userId],
  );

  const value = useMemo(
    () => ({
      role: stored ?? derived ?? "creator",
      resolved: userId === undefined || stored !== null || derived !== null,
      setRole,
    }),
    [userId, stored, derived, setRole],
  );
  return (
    <StorytellerWorkspaceRoleContext.Provider value={value}>
      {children}
    </StorytellerWorkspaceRoleContext.Provider>
  );
}
