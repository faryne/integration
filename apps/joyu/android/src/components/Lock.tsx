/** 要登入才能用的小鎖頭；badge 是疊在圖示按鈕右下角 */
export const Lock = ({ badge = false }: { badge?: boolean }) => (
  <svg
    aria-hidden="true"
    className={badge ? "lock lock-badge" : "lock"}
    fill="none"
    stroke="currentColor"
    strokeLinecap="round"
    strokeWidth="2.4"
    viewBox="0 0 24 24"
  >
    <rect fill="currentColor" height="9" rx="2" width="14" x="5" y="11" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
);
