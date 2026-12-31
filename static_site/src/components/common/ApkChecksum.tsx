import { useState } from "react";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import { Box, Button, Stack, Typography } from "@mui/material";

import { CustomSnackbar } from "@/components/common/CustomSnackbar.tsx";

/** APK 的 SHA-256 與複製按鈕，讓使用者核對下載的檔案 */
export function ApkChecksum({ sha256 }: { sha256: string }) {
  const [snack, setSnack] = useState({ open: false, failed: false });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(sha256);
      setSnack({ open: true, failed: false });
    } catch {
      setSnack({ open: true, failed: true });
    }
  };

  return (
    <Box>
      <Stack
        alignItems="center"
        direction="row"
        justifyContent="space-between"
        spacing={1}
      >
        <Typography fontSize={14} fontWeight={700}>
          APK 的 SHA-256
        </Typography>
        <Button
          aria-label="複製 SHA-256"
          onClick={() => void copy()}
          size="small"
          startIcon={<ContentCopyIcon />}
        >
          複製
        </Button>
      </Stack>
      <Typography
        color="text.secondary"
        fontSize={13}
        sx={{ overflowWrap: "anywhere" }}
      >
        {sha256}
      </Typography>
      <CustomSnackbar
        message={
          snack.failed ? "複製失敗，請手動選取 SHA-256" : "已複製 SHA-256"
        }
        onClose={(_, reason) => {
          // 提示還開著時再按「複製」也算 clickaway，不忽略的話新的提示會馬上關掉
          if (reason === "clickaway") return;
          setSnack((prev) => ({ ...prev, open: false }));
        }}
        open={snack.open}
        severity={snack.failed ? "error" : "success"}
      />
    </Box>
  );
}
