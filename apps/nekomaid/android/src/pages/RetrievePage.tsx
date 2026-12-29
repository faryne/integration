import {
  Box,
  Button,
  IconButton,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";

import { ConfirmDialog } from "@app/components/ConfirmDialog.tsx";
import { RetrieveRow } from "@app/components/RetrieveRow.tsx";
import { TabBar } from "@app/components/TabBar.tsx";
import neko from "@app/neko.webp";
import { handleRetrieveText } from "@app/lib/retrieve.ts";
import { clearRecords, useRetrieveHistory } from "@app/lib/retrieveHistory.ts";

// 還沒有標題的紀錄會各查一次作品，不要一次全部畫出來
const pageSize = 50;

/** 抓圖分頁：教使用者從其他 App 分享、貼網址、看這支手機的抓圖紀錄 */
export function RetrievePage() {
  const navigate = useNavigate();
  const records = useRetrieveHistory();
  const [url, setUrl] = useState("");
  const [limit, setLimit] = useState(pageSize);
  const [clearing, setClearing] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (handleRetrieveText(url, navigate)) setUrl("");
  };

  return (
    <Stack
      component="main"
      spacing={2.25}
      sx={{
        pb: "calc(24px + var(--tab-bar-height))",
        pt: "calc(20px + var(--safe-top))",
        px: 2.5,
      }}
    >
      <Typography component="h1" fontWeight={900} variant="h5">
        抓圖
      </Typography>
      <Stack
        alignItems="center"
        direction="row"
        spacing={0.5}
        sx={{ bgcolor: "primary.light", borderRadius: 6, pl: 2.25, py: 2 }}
      >
        <Box sx={{ flex: 1 }}>
          <Typography fontSize={17} fontWeight={900} sx={{ mb: 0.75 }}>
            在 Pixiv 按「分享」，選抓圖器就好
          </Typography>
          <Typography fontSize={14} sx={{ color: "#5E4A41" }}>
            Niconico 靜畫和 TINAMI
            的作品頁也可以。在瀏覽器長按作品連結也能分享。
          </Typography>
        </Box>
        <Box
          alt=""
          component="img"
          src={neko}
          sx={{ flex: "none", height: 118, objectFit: "contain", width: 104 }}
        />
      </Stack>
      <Stack
        component="form"
        direction="row"
        noValidate
        onSubmit={submit}
        spacing={1}
      >
        <TextField
          fullWidth
          label="或貼上作品網址"
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://www.pixiv.net/artworks/…"
          slotProps={{ htmlInput: { enterKeyHint: "go", inputMode: "url" } }}
          sx={{ bgcolor: "background.paper" }}
          value={url}
        />
        <Button
          disabled={!url.trim()}
          sx={{ flex: "none", px: 2.75 }}
          type="submit"
          variant="contained"
        >
          抓取
        </Button>
      </Stack>
      <Box component="section">
        <Stack
          alignItems="center"
          direction="row"
          justifyContent="space-between"
          sx={{ minHeight: 48 }}
        >
          <Typography component="h2" fontSize={16} fontWeight={900}>
            這支手機抓過的
          </Typography>
          {records.length > 0 && (
            <IconButton
              aria-label="清除抓圖紀錄"
              edge="end"
              onClick={() => setClearing(true)}
            >
              <DeleteOutlineIcon />
            </IconButton>
          )}
        </Stack>
        {records.length ? (
          records
            .slice(0, limit)
            .map((record) => (
              <RetrieveRow
                key={`${record.site}/${record.artworkId}`}
                record={record}
              />
            ))
        ) : (
          <Typography color="text.secondary" fontSize={14}>
            還沒有紀錄
          </Typography>
        )}
        {records.length > limit && (
          <Button fullWidth onClick={() => setLimit(limit + pageSize)}>
            顯示更多
          </Button>
        )}
      </Box>
      <ConfirmDialog
        confirmLabel="清除"
        description="只會清掉這支手機上的紀錄，站上的作品不受影響。"
        onClose={() => setClearing(false)}
        onConfirm={clearRecords}
        open={clearing}
        title="清除抓圖紀錄？"
      />
      <TabBar />
    </Stack>
  );
}
