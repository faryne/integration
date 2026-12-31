import type { ReactNode } from "react";

import { Lock } from "@app/components/Lock.tsx";

/** 圓角選項：篩選條件、片單分類；locked 是要登入才能用，按下去由呼叫端提示 */
export function Pill({
  label,
  icon,
  selected,
  locked = false,
  onClick,
}: {
  label: string;
  /** 放在文字前面；還沒登入時換成鎖頭 */
  icon?: ReactNode;
  selected: boolean;
  locked?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      aria-disabled={locked}
      aria-pressed={selected}
      className="pill"
      onClick={onClick}
      type="button"
    >
      {locked ? <Lock /> : icon}
      {label}
    </button>
  );
}
