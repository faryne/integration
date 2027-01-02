import { ErrorPage } from "@/pages/ErrorPage.tsx";

function formatMaintenanceRetryMessage(retryAt: string | null) {
  if (!retryAt) {
    return undefined;
  }
  const retryDate = new Date(retryAt);
  if (Number.isNaN(retryDate.getTime())) {
    return undefined;
  }
  const formatted = retryDate.toLocaleString("zh-TW", {
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  return `預計 ${formatted} 恢復服務，請稍後再回來看看。`;
}

/** 後端維護中時整站換成這一頁 */
export function MaintenancePage({ retryAt }: { retryAt: string | null }) {
  return (
    <ErrorPage code={503} message={formatMaintenanceRetryMessage(retryAt)} />
  );
}
