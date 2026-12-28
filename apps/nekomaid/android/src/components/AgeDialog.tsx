import { ConfirmDialog } from "@app/components/ConfirmDialog.tsx";
import { updateSettings } from "@app/lib/settings.ts";

/** 確認年滿 18 歲後才打開「顯示 R18 作品」；設定頁與 R18 作品頁共用 */
export function AgeDialog(props: { open: boolean; onClose: () => void }) {
  return (
    <ConfirmDialog
      {...props}
      confirmLabel="我已年滿 18 歲"
      description="R18 作品包含成人內容。請確認你已年滿 18 歲，並同意在這支手機上顯示。之後可以在「設定」關閉。"
      onConfirm={() => updateSettings({ showR18: true })}
      title="確認年齡"
    />
  );
}
