/** 圓角選項：篩選條件、片單分類 */
export function Pill({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      aria-pressed={selected}
      className="pill"
      onClick={onClick}
      type="button"
    >
      {label}
    </button>
  );
}
