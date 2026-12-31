import "@app/components/LoginPrompt.css";

import { useState } from "react";

import { useAccount } from "@app/lib/account.ts";
import { useBackHandler } from "@app/lib/backButton.ts";
import { clearSignals } from "@app/lib/signals.ts";
import { showSnack } from "@app/lib/snack.ts";

/** 設定裡的「清除找配菜紀錄」；沒登入就沒有紀錄可清 */
export function ClearSignals() {
  const account = useAccount();
  const [asking, setAsking] = useState(false);
  if (!account) return null;
  return (
    <section>
      <div className="section-head">
        <h2>找配菜紀錄</h2>
      </div>
      <p className="note">
        跳過、點開和播放過的影片會存在你的帳號，之後用來推薦合口味的片，保留 180
        天。
      </p>
      <div className="clear-signals">
        <button
          className="btn btn-line"
          onClick={() => setAsking(true)}
          type="button"
        >
          清除找配菜紀錄
        </button>
      </div>
      {asking && <Confirm onClose={() => setAsking(false)} />}
    </section>
  );
}

function Confirm({ onClose }: { onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  useBackHandler(true, onClose);
  const clear = async () => {
    setBusy(true);
    try {
      await clearSignals();
      showSnack("已清除找配菜紀錄");
      onClose();
    } catch {
      showSnack("清除失敗，請再試一次");
      setBusy(false);
    }
  };
  return (
    <div className="login-prompt">
      <button aria-label="關閉" onClick={onClose} type="button" />
      <div
        aria-describedby="clear-signals-note"
        aria-labelledby="clear-signals-title"
        aria-modal="true"
        role="alertdialog"
      >
        <h2 id="clear-signals-title">清除找配菜紀錄？</h2>
        <p className="note" id="clear-signals-note">
          只會清除跳過、點開和播放的紀錄，清除後無法復原。片單和追蹤不受影響，仍會用來推薦。
        </p>
        <div className="login-prompt-actions">
          <button
            className="btn login-prompt-cancel"
            onClick={onClose}
            type="button"
          >
            先不要
          </button>
          <button
            className="btn btn-fill"
            disabled={busy}
            onClick={() => void clear()}
            type="button"
          >
            清除
          </button>
        </div>
      </div>
    </div>
  );
}
