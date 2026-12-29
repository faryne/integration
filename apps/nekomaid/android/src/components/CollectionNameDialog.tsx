import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from "@mui/material";
import { type FormEvent, useState } from "react";

import { useBackHandler } from "@app/lib/backButton.ts";

/** 新增與重新命名收藏集共用；打開時才掛上，輸入框每次都從 initialName 開始 */
export function CollectionNameDialog({
  title,
  confirmLabel,
  initialName = "",
  onSubmit,
  onClose,
}: {
  title: string;
  confirmLabel: string;
  initialName?: string;
  onSubmit: (name: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(initialName);
  useBackHandler(true, onClose);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    onSubmit(name);
    onClose();
  };

  return (
    <Dialog fullWidth onClose={onClose} open>
      <form onSubmit={submit}>
        <DialogTitle fontWeight={900}>{title}</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            label="名稱"
            margin="dense"
            onChange={(event) => setName(event.target.value)}
            slotProps={{ htmlInput: { enterKeyHint: "done", maxLength: 50 } }}
            value={name}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={onClose}>取消</Button>
          <Button disabled={!name.trim()} type="submit" variant="contained">
            {confirmLabel}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
