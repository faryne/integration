import "./AgeGate.css";

import { App } from "@capacitor/app";
import type { ReactNode } from "react";

import { updateSettings, useSettings } from "@app/lib/settings.ts";

/** 第一次打開先確認年滿 18 歲；確認前不載入任何內容 */
export function AgeGate({ children }: { children: ReactNode }) {
  const { ageConfirmed } = useSettings();
  if (ageConfirmed) return children;
  return (
    <main className="age-gate">
      <p className="logo">joyu</p>
      <h1>你已年滿 18 歲嗎？</h1>
      <p className="note">
        這裡包含成人內容與成人作品資料，未滿 18 歲請勿使用。
      </p>
      <button
        className="btn btn-fill"
        onClick={() => updateSettings({ ageConfirmed: true })}
        type="button"
      >
        我已年滿 18 歲
      </button>
      <button
        className="btn btn-line"
        onClick={() => void App.exitApp()}
        type="button"
      >
        離開
      </button>
    </main>
  );
}
