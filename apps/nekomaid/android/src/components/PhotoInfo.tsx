import { Box, Stack, Typography } from "@mui/material";

import type { NekomaidPhoto } from "@/types/nekomaid.ts";
import { photoInfo } from "@app/lib/photo.ts";

/** 作品頁抽屜裡的圖片資訊：目前這張的尺寸、檔案大小、格式；沒有資料的欄位不顯示 */
export function PhotoInfo({
  photo,
  page,
}: {
  photo: NekomaidPhoto;
  /** 第幾張（從 1 開始）；只有一張時不傳 */
  page?: number;
}) {
  const { dimensions, fileSize, format } = photoInfo(photo);
  const fields = [
    { label: "尺寸 (px)", value: dimensions, grow: 1.5 },
    { label: "檔案大小", value: fileSize, grow: 1 },
    { label: "格式", value: format, grow: 0.9 },
  ].filter(({ value }) => value);
  if (!fields.length) return null;
  return (
    <Box sx={{ px: 2.5 }}>
      <Stack
        alignItems="baseline"
        direction="row"
        justifyContent="space-between"
        sx={{ mb: 1 }}
      >
        <Typography component="h2" fontSize={16} fontWeight={900}>
          圖片資訊
        </Typography>
        {page && (
          <Typography color="text.secondary" fontSize={13}>
            第 {page} 張
          </Typography>
        )}
      </Stack>
      <Box
        component="dl"
        sx={{
          bgcolor: "background.paper",
          border: 1,
          borderColor: "divider",
          borderRadius: 4,
          display: "flex",
          m: 0,
          py: 1.5,
        }}
      >
        {fields.map(({ label, value, grow }, position) => (
          <Box
            key={label}
            sx={{
              // borderLeft 會重設顏色，borderColor 要寫在後面
              borderLeft: position > 0 ? 1 : 0,
              borderColor: "divider",
              flex: `${grow} 1 auto`,
              px: 1.75,
            }}
          >
            <Typography color="text.secondary" component="dt" fontSize={12}>
              {label}
            </Typography>
            <Typography
              component="dd"
              fontSize={16}
              fontWeight={700}
              noWrap
              sx={{ m: 0 }}
            >
              {value}
            </Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
