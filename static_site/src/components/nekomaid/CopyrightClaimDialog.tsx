import { Link as RouterLink } from "react-router-dom";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from "@mui/material";

import {
  CopyrightClaimDone,
  CopyrightClaimFields,
} from "@/components/nekomaid/copyrightClaimForm.tsx";
import { useCopyrightClaimForm } from "@/components/nekomaid/useCopyrightClaimForm.ts";
import {
  claimScopeLabel,
  type CopyrightClaimTarget,
} from "@/helpers/nekomaidForbidden.ts";

/** 版權申告的對話框：範圍由入口決定，裡面不再讓人選。網站作品頁的小旗子與 Android 版的「更多」選單共用 */
export function CopyrightClaimDialog({
  target,
  open,
  onClose,
}: {
  target: CopyrightClaimTarget;
  open: boolean;
  onClose: () => void;
}) {
  const form = useCopyrightClaimForm();
  const { site, authorId, artworkId } = target;

  return (
    <Dialog
      fullWidth
      maxWidth="sm"
      onClose={onClose}
      open={open}
      // 關閉動畫結束後清空，下次開啟是新的表單
      slotProps={{ transition: { onExited: form.reset } }}
    >
      {form.resultPath ? (
        <>
          <DialogContent>
            <CopyrightClaimDone path={form.resultPath} />
          </DialogContent>
          <DialogActions sx={{ justifyContent: "center", pb: 2 }}>
            <Button
              component={RouterLink}
              onClick={onClose}
              to={form.resultPath}
              variant="outlined"
            >
              查看我送出的申告
            </Button>
            <Button onClick={onClose} variant="contained">
              關閉
            </Button>
          </DialogActions>
        </>
      ) : (
        <>
          <DialogTitle>版權申告</DialogTitle>
          <DialogContent>
            <Stack spacing={2}>
              <Typography>申告範圍：{claimScopeLabel(target)}</Typography>
              <CopyrightClaimFields form={form} />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={onClose}>取消</Button>
            <Button
              disabled={form.pending}
              onClick={() => form.submit(site, authorId, artworkId)}
              variant="contained"
            >
              送出
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
