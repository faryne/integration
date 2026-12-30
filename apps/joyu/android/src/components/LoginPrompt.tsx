import "./LoginPrompt.css";

import { useBackHandler } from "@app/lib/backButton.ts";
import { closeLoginAsk, useLoginAsk } from "@app/lib/loginGate.ts";
import { goLogin } from "@app/lib/navigation.ts";

/** 還沒登入就按追蹤、想看等按鈕時的提示 */
export function LoginPrompt() {
  const action = useLoginAsk();
  useBackHandler(Boolean(action), closeLoginAsk);
  if (!action) return null;
  return (
    <div className="login-prompt">
      <button aria-label="關閉提示" onClick={closeLoginAsk} type="button" />
      <div
        aria-describedby="login-prompt-note"
        aria-labelledby="login-prompt-title"
        aria-modal="true"
        role="alertdialog"
      >
        <h2 id="login-prompt-title">登入後才能{action}</h2>
        <p className="note" id="login-prompt-note">
          追蹤與片單會存在你的帳號，和 joyu.fyi 網站同步。
        </p>
        <div className="login-prompt-actions">
          <button
            className="btn login-prompt-cancel"
            onClick={closeLoginAsk}
            type="button"
          >
            先不要
          </button>
          <button
            className="btn btn-fill"
            onClick={() => {
              closeLoginAsk();
              goLogin(action);
            }}
            type="button"
          >
            去登入
          </button>
        </div>
      </div>
    </div>
  );
}

/** 要登入才有內容的地方 */
export const LoginEmpty = ({
  title,
  note,
}: {
  title: string;
  note: string;
}) => (
  <div className="login-empty">
    <b>{title}</b>
    <p className="note">{note}</p>
    <button
      className="btn btn-fill"
      onClick={() => goLogin("使用追蹤和片單")}
      type="button"
    >
      去登入
    </button>
  </div>
);
