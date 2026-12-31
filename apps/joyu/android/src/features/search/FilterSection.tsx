import "./FilterSection.css";

import { type ReactNode, useId } from "react";

import { Icon } from "@app/components/Icon.tsx";

/** 篩選裡可以收合的一區；收起來時標題旁邊仍看得到選了什麼 */
export function FilterSection({
  label,
  summary,
  open,
  onToggle,
  children,
}: {
  label: string;
  /** 這一區目前的條件；沒選就不顯示 */
  summary?: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section className="filter-section">
      <button
        aria-controls={id}
        aria-expanded={open}
        onClick={onToggle}
        type="button"
      >
        <b>{label}</b>
        <span className="ellipsis">{summary}</span>
        <Icon name={open ? "up" : "down"} size={20} />
      </button>
      <div hidden={!open} id={id}>
        {children}
      </div>
    </section>
  );
}
