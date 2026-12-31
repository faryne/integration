import "./RangeField.css";

import type { CSSProperties } from "react";

import type { Range } from "@app/lib/search.ts";

/** 兩個把手的滑桿，拉到底的那一側就是不限；兩邊都不限時回傳 undefined */
export function RangeField({
  label,
  text,
  min,
  max,
  value,
  onChange,
}: {
  label: string;
  /** 目前範圍的說明 */
  text: string;
  min: number;
  max: number;
  value?: Range;
  onChange: (value: Range | undefined) => void;
}) {
  const low = value?.[0] || min;
  const high = value?.[1] || max;
  const change = (low: number, high: number) =>
    onChange(
      low <= min && high >= max
        ? undefined
        : [low <= min ? 0 : low, high >= max ? 0 : high],
    );
  const percent = (at: number) => `${((at - min) / (max - min)) * 100}%`;
  return (
    <div
      aria-label={label}
      className={`range-field ${value ? "range-set" : ""}`}
      role="group"
    >
      <p>
        <span className="note">{label}</span>
        <b className={value ? "" : "mute"}>{text}</b>
      </p>
      <div
        className="range-slider"
        style={
          { "--low": percent(low), "--high": percent(high) } as CSSProperties
        }
      >
        {/* 拉過另一個把手時把它一起推走，兩個疊在一起才拉得開 */}
        <input
          aria-label={`${label}最小`}
          aria-valuetext={low === min ? "不限" : undefined}
          max={max}
          min={min}
          onChange={(e) => {
            const next = Number(e.target.value);
            change(next, Math.max(next, high));
          }}
          // 兩個把手都在右端時，要拉得到這一個
          style={{ zIndex: low > (min + max) / 2 ? 1 : undefined }}
          type="range"
          value={low}
        />
        <input
          aria-label={`${label}最大`}
          aria-valuetext={high === max ? "不限" : undefined}
          max={max}
          min={min}
          onChange={(e) => {
            const next = Number(e.target.value);
            change(Math.min(low, next), next);
          }}
          type="range"
          value={high}
        />
      </div>
    </div>
  );
}
