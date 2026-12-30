import { Pill } from "@app/components/Pill.tsx";
import {
  type AppSettings,
  updateSettings,
  useSettings,
} from "@app/lib/settings.ts";

import { Account } from "./Account.tsx";

const playerModes: {
  value: AppSettings["playerMode"];
  label: string;
  description: string;
}[] = [
  {
    value: "sheet",
    label: "在 app 內開啟",
    description: "從下方滑出，關掉就回到影片資料",
  },
  { value: "browser", label: "用瀏覽器開啟", description: "跳到手機的瀏覽器" },
];

const themes = [
  { value: "light", label: "淺色" },
  { value: "dark", label: "深色" },
] as const;

export function Settings() {
  const { playerMode, theme } = useSettings();
  return (
    <>
      <Account />
      <section>
        <div className="section-head">
          <h2>MissAV 開啟方式</h2>
        </div>
        <div aria-label="MissAV 開啟方式" role="radiogroup">
          {playerModes.map(({ value, label, description }) => (
            <button
              aria-checked={value === playerMode}
              className="setting-option"
              key={value}
              onClick={() => updateSettings({ playerMode: value })}
              role="radio"
              type="button"
            >
              <span>
                <b>{label}</b>
                <span className="note">{description}</span>
              </span>
            </button>
          ))}
        </div>
      </section>
      <section>
        <div className="section-head">
          <h2>外觀</h2>
        </div>
        <div className="wrap">
          {themes.map(({ value, label }) => (
            <Pill
              key={value}
              label={label}
              onClick={() => updateSettings({ theme: value })}
              selected={value === theme}
            />
          ))}
        </div>
      </section>
      <section>
        <div className="section-head">
          <h2>資料</h2>
        </div>
        <p className="note">
          追蹤與片單只存在這支手機，移除 app 就會消失。目前登入後也還不會和
          joyu.fyi 網站同步。
        </p>
      </section>
      <p className="note">版本 {__APP_VERSION__}</p>
    </>
  );
}
