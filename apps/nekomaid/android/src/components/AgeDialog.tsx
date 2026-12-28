import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from "@mui/material";

import { useBackHandler } from "@app/lib/backButton.ts";
import { updateSettings } from "@app/lib/settings.ts";

/** 確認年滿 18 歲後才打開「顯示 R18 作品」；設定頁與 R18 作品頁共用 */
export function AgeDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  useBackHandler(open, onClose);
  return (
    <Dialog onClose={onClose} open={open}>
      <DialogTitle fontWeight={900}>確認年齡</DialogTitle>
      <DialogContent>
        <DialogContentText>
          R18 作品包含成人內容。請確認你已年滿 18
          歲，並同意在這支手機上顯示。之後可以在「設定」關閉。
        </DialogContentText>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>取消</Button>
        <Button
          onClick={() => {
            updateSettings({ showR18: true });
            onClose();
          }}
          variant="contained"
        >
          我已年滿 18 歲
        </Button>
      </DialogActions>
    </Dialog>
  );
}
