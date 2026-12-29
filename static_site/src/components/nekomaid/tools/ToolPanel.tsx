import type { ReactNode } from "react";
import DownloadIcon from "@mui/icons-material/Download";
import { Box, Button, Stack, Typography } from "@mui/material";

interface ToolPanelProps {
  description: string;
  action: string;
  /** 沒有網址時按鈕不能按（還沒讀到，或還沒發佈） */
  href?: string;
  requirement: string;
  steps: { title: string; description: ReactNode }[];
  /** 示意圖；只在電腦版顯示，手機才能一頁看完 */
  image: string;
  imageAlt: string;
  children?: ReactNode;
}

/** 抓圖工具頁的一個 tab：說明、安裝按鈕、步驟 */
export function ToolPanel({
  description,
  action,
  href,
  requirement,
  steps,
  image,
  imageAlt,
  children,
}: ToolPanelProps) {
  return (
    <Box
      sx={{
        alignItems: "center",
        display: "grid",
        gap: 6,
        gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "1fr 480px" },
      }}
    >
      <Stack spacing={1.75}>
        <Typography>{description}</Typography>
        <Button
          disabled={!href}
          href={href}
          size="large"
          startIcon={<DownloadIcon />}
          sx={{
            alignSelf: { md: "flex-start" },
            "&:hover": { bgcolor: "#9C2C52" },
            bgcolor: "#B93A64",
            borderRadius: "28px",
            fontWeight: 700,
            minHeight: 50,
            px: 3.5,
            textTransform: "none",
          }}
          variant="contained"
        >
          {action}
        </Button>
        <Typography color="text.secondary" variant="body2">
          {requirement}
        </Typography>
        <Stack
          component="ol"
          spacing={1.25}
          sx={{ listStyle: "none", m: 0, p: 0 }}
        >
          {steps.map((step, index) => (
            <Stack
              component="li"
              direction="row"
              key={step.title}
              spacing={1.5}
            >
              <Typography
                aria-hidden
                sx={{
                  bgcolor: "#F9E1E8",
                  borderRadius: "50%",
                  color: "#9C2C52",
                  flexShrink: 0,
                  fontSize: 14,
                  fontWeight: 900,
                  height: 28,
                  lineHeight: "28px",
                  textAlign: "center",
                  width: 28,
                }}
              >
                {index + 1}
              </Typography>
              <Box>
                <Typography fontWeight={700} lineHeight="28px">
                  {step.title}
                </Typography>
                <Typography color="text.secondary" variant="body2">
                  {step.description}
                </Typography>
              </Box>
            </Stack>
          ))}
        </Stack>
        {children}
      </Stack>
      <Box
        alt={imageAlt}
        component="img"
        src={image}
        sx={{
          borderRadius: "16px",
          display: { xs: "none", md: "block" },
          width: "100%",
        }}
      />
    </Box>
  );
}
