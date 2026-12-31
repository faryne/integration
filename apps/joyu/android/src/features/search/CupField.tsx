import "@app/components/TextField.css";
import "./CupField.css";

import { useState } from "react";

import { Pill } from "@app/components/Pill.tsx";
import { cupOptions, hasCups, parseCups, typedCups } from "@app/lib/cups.ts";

/** 罩杯：點選項，或自己打（K 以上要單獨找、AA 這類沒有選項的） */
export function CupField({
  cups = [],
  onChange,
}: {
  cups?: string[];
  onChange: (cups: string[] | undefined) => void;
}) {
  // 留著打的原文，逗號才不會打到一半被吃掉
  const [text, setText] = useState("");
  const typed = typedCups(cups);
  // 打的是已經有的選項（例如 D）時，改成那個選項亮起來；清除條件時也跟著清空
  const same = typed.join() === parseCups(text).join();
  const change = (next: string[]) =>
    onChange(next.length > 0 ? [...new Set(next)] : undefined);
  return (
    <div>
      <p className="note">罩杯（可以選好幾個）</p>
      <div className="wrap">
        {cupOptions.map(({ label, cups: option }) => {
          const selected = hasCups(cups, option);
          return (
            <Pill
              key={label}
              label={label}
              onClick={() => {
                const rest = cups.filter((cup) => !option.includes(cup));
                change(selected ? rest : [...rest, ...option]);
              }}
              selected={selected}
            />
          );
        })}
        <input
          aria-label="自己輸入罩杯"
          autoCapitalize="characters"
          autoComplete="off"
          className="text-field cup-input"
          enterKeyHint="done"
          onChange={(e) => {
            setText(e.target.value);
            change([
              ...cups.filter((cup) => !typed.includes(cup)),
              ...parseCups(e.target.value),
            ]);
          }}
          onKeyDown={(e) => {
            // 按下完成就收鍵盤
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          placeholder="自己輸入，例如 K、M"
          value={same ? text : typed.join("、")}
        />
      </div>
    </div>
  );
}
