import "./LoginPrompt.css";

import { useId } from "react";

import { useBackHandler } from "@app/lib/backButton.ts";

/** 刪除、清除前的確認；busy 是正在送出 */
export function ConfirmDialog({
  title,
  note,
  action,
  busy,
  onConfirm,
  onClose,
}: {
  title: string;
  note: string;
  action: string;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const id = useId();
  useBackHandler(true, onClose);
  return (
    <div className="login-prompt">
      <button aria-label="關閉" onClick={onClose} type="button" />
      <div
        aria-describedby={`${id}-note`}
        aria-labelledby={`${id}-title`}
        aria-modal="true"
        role="alertdialog"
      >
        <h2 id={`${id}-title`}>{title}</h2>
        <p className="note" id={`${id}-note`}>
          {note}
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
            onClick={onConfirm}
            type="button"
          >
            {action}
          </button>
        </div>
      </div>
    </div>
  );
}
