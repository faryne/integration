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
  const typed = typedCups(cups);
  // 正在打的原文與開始打之前其他已選的；打完（完成或點別的地方）才收起來。
  // 打到一半不能整理：A 有選項可以亮，一收走就打不出 AA
  const [draft, setDraft] = useState<{ text: string; others: string[] }>();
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
            const text = e.target.value;
            const others =
              draft?.others ?? cups.filter((cup) => !typed.includes(cup));
            setDraft({ text, others });
            change([...others, ...parseCups(text)]);
          }}
          // 打的是已經有的選項（例如 D）時，改成那個選項亮起來
          onBlur={() => setDraft(undefined)}
          onKeyDown={(e) => {
            // 按下完成就收鍵盤
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          placeholder="自己輸入，例如 K、M"
          value={draft?.text ?? typed.join("、")}
        />
      </div>
    </div>
  );
}
