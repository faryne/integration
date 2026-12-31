import { Box, Typography } from "@mui/material";

const steps = [
  {
    title: "下載並打開 APK",
    description: "用手機下載，完成後從通知或「下載」資料夾打開檔案。",
  },
  {
    title: "允許安裝",
    description:
      "第一次安裝時，手機會問要不要允許這個瀏覽器安裝 App，請選允許。",
  },
  {
    title: "按「安裝」",
    description: "之後有新版本時 App 會提醒，更新後設定和登入都會保留。",
  },
];

export function InstallSteps() {
  return (
    <Box
      component="ol"
      sx={{
        display: "grid",
        gap: 2,
        gridTemplateColumns: { xs: "1fr", md: "repeat(3, minmax(0, 1fr))" },
        listStyle: "none",
        m: 0,
        p: 0,
      }}
    >
      {steps.map(({ title, description }, i) => (
        <Box
          component="li"
          key={title}
          sx={{ display: "flex", gap: 1.5, minWidth: 0 }}
        >
          <Typography
            sx={{ color: "primary.main", fontSize: 22, fontWeight: 800 }}
          >
            {i + 1}
          </Typography>
          <Box>
            <Typography sx={{ fontWeight: 700, lineHeight: "33px" }}>
              {title}
            </Typography>
            <Typography sx={{ color: "text.secondary", fontSize: 14 }}>
              {description}
            </Typography>
          </Box>
        </Box>
      ))}
    </Box>
  );
}
