import { createContext, useContext } from "react";

// 工作台角色：決定介面顯示「創作者」還是「讀者」那一組功能。
// 純粹是介面偏好，不是權限——後端不知道這件事，任何人隨時可以切。
export type StorytellerWorkspaceRole = "creator" | "reader";

export const storytellerWorkspaceRoleStorageKey = "steamloom.workspaceRole";

// 讀本機紀錄。紀錄連同帳號 id 一起存，同一個瀏覽器換帳號登入時 id 對不上，
// 就當作沒有紀錄、重新套預設規則。
export function readStoredWorkspaceRole(
  userId: number | undefined,
): StorytellerWorkspaceRole | null {
  if (userId === undefined || typeof window === "undefined") return null;
  try {
    const stored = JSON.parse(
      window.localStorage.getItem(storytellerWorkspaceRoleStorageKey) ?? "null",
    ) as { userId?: number; role?: string } | null;
    return stored?.userId === userId &&
      (stored.role === "creator" || stored.role === "reader")
      ? stored.role
      : null;
  } catch {
    return null;
  }
}

export function storeWorkspaceRole(
  userId: number,
  role: StorytellerWorkspaceRole,
) {
  window.localStorage.setItem(
    storytellerWorkspaceRoleStorageKey,
    JSON.stringify({ userId, role }),
  );
}

interface StorytellerWorkspaceRoleContextValue {
  role: StorytellerWorkspaceRole;
  // 角色還沒確定（登入後、本機沒有紀錄、專案列表還在載入）時為 false；
  // 這段期間不要依角色轉址或顯示只屬於某個角色的入口，避免閃一下又變。
  resolved: boolean;
  setRole: (role: StorytellerWorkspaceRole) => void;
}

export const StorytellerWorkspaceRoleContext =
  createContext<StorytellerWorkspaceRoleContextValue | null>(null);

export function useStorytellerWorkspaceRole() {
  const context = useContext(StorytellerWorkspaceRoleContext);
  if (!context) {
    throw new Error(
      "useStorytellerWorkspaceRole must be used within StorytellerLayout",
    );
  }
  return context;
}
