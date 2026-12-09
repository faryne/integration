import { Box, Button, Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";
import type { StorytellerNotification } from "@/types/storytellerNotification.ts";
import { notificationDiscussionPath } from "./storytellerNotificationUI.ts";

// 討論版通知（有人在我的作品開串、回覆我的討論串、回覆我的留言）的內文：
// 對方說了什麼（後端已遮蔽劇透／R18）＋「前往討論」。作品已經讀不到的話，討論頁自己會擋。
export function DiscussionNotificationBody({ n }: { n: StorytellerNotification }) {
  const { t } = useTranslation();
  const path = notificationDiscussionPath(n);
  return (
    <Stack spacing={1.5}>
      {n.payload.body && (
        <Typography variant="body2" sx={{ whiteSpace: "pre-line" }}>
          {n.payload.body}
        </Typography>
      )}
      {path && (
        <Box>
          <Button variant="contained" component={RouterLink} to={path}>
            {t("web.notification.detail.openDiscussion")}
          </Button>
        </Box>
      )}
    </Stack>
  );
}
