import "./LoginPrompt.css";
import "./UpdatePrompt.css";

import { useBackHandler } from "@app/lib/backButton.ts";
import { useLoginAsk } from "@app/lib/loginGate.ts";
import { useSheetStack, useTab } from "@app/lib/navigation.ts";
import {
  dismissUpdate,
  downloadUpdate,
  type Update,
  useUpdate,
} from "@app/lib/update.ts";

/** 有新版本時的提示；只在首頁、沒有打開別的東西時出現，不打斷看片和找配菜 */
export function UpdatePrompt() {
  const { update, prompt } = useUpdate();
  const tab = useTab();
  const sheetOpen = useSheetStack().length > 0;
  const askingLogin = Boolean(useLoginAsk());
  if (!update || !prompt || tab !== "home" || sheetOpen || askingLogin)
    return null;
  return <Prompt update={update} />;
}

function Prompt({ update }: { update: Update }) {
  const close = () => dismissUpdate(update.version);
  useBackHandler(true, close);
  return (
    <div className="login-prompt">
      <button aria-label="關閉提示" onClick={close} type="button" />
      <div
        aria-describedby="update-prompt-note"
        aria-labelledby="update-prompt-title"
        aria-modal="true"
        role="alertdialog"
      >
        <h2 id="update-prompt-title">有新版本 {update.version}</h2>
        <ul className="update-notes">
          {update.notes.map((note, i) => (
            <li key={i}>{note}</li>
          ))}
        </ul>
        <p className="note" id="update-prompt-note">
          會用瀏覽器下載，下載完打開檔案就能更新。設定和登入都會保留。
        </p>
        <div className="login-prompt-actions">
          <button
            className="btn login-prompt-cancel"
            onClick={close}
            type="button"
          >
            先不要
          </button>
          <button
            className="btn btn-fill"
            onClick={() => {
              close();
              void downloadUpdate(update);
            }}
            type="button"
          >
            下載更新
          </button>
        </div>
      </div>
    </div>
  );
}
