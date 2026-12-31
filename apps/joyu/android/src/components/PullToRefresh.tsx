import "./PullToRefresh.css";

import { type ReactNode, useState } from "react";

import { Icon } from "./Icon.tsx";
import { usePull } from "./usePull.ts";

/** 頁面的捲動區；捲到最上面再往下拉會重新整理 */
export function PullToRefresh({
  className = "",
  onRefresh,
  children,
}: {
  className?: string;
  /** 抓完才 resolve，圖示會轉到那時候 */
  onRefresh: () => Promise<unknown>;
  children: ReactNode;
}) {
  // touch-action 要在碰到螢幕前就決定好
  const [atTop, setAtTop] = useState(true);
  const { distance, pulling, armed, refreshing, pull } = usePull(onRefresh);
  return (
    <div className="pull-root">
      <span
        aria-label={refreshing ? "重新整理中" : undefined}
        className={`pull-mark ${pulling ? "pulling" : ""} ${armed || refreshing ? "armed" : ""} ${refreshing ? "refreshing" : ""}`}
        role="status"
        style={{
          transform: `translateY(${distance}px) rotate(${refreshing ? 0 : distance * 3}deg)`,
        }}
      >
        <Icon name="sync" size={20} />
      </span>
      <div
        className={`scroll ${atTop ? "at-top" : ""} ${className}`}
        onScroll={(e) => {
          if (e.target === e.currentTarget)
            setAtTop(e.currentTarget.scrollTop <= 0);
        }}
        {...pull}
      >
        {children}
      </div>
    </div>
  );
}
