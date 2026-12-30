import { Lock } from "@app/components/Lock.tsx";

/** 圓角選項：篩選條件、片單分類；locked 是要登入才能用，按下去由呼叫端提示 */
export function Pill({
  label,
  selected,
  locked = false,
  onClick,
}: {
  label: string;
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
      {locked && <Lock />}
      {label}
    </button>
  );
}
