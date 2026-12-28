import { Box, ButtonBase } from "@mui/material";

/** 頁面縮圖。API 沒有每一張的縮圖，只有看過（已下載）的顯示圖片，其他顯示頁碼，避免一次下載全部原圖 */
export function PageThumb({
  url,
  page,
  active,
  onClick,
}: {
  /** 看過才有值 */
  url?: string;
  page: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <ButtonBase
      aria-current={active ? "page" : undefined}
      aria-label={`第 ${page + 1} 張`}
      onClick={onClick}
      sx={{
        aspectRatio: "3 / 4",
        bgcolor: "rgba(255, 255, 255, 0.14)",
        borderRadius: 1.5,
        color: "#fff",
        fontSize: 14,
        fontWeight: 700,
        outline: active ? "2px solid" : "none",
        outlineColor: "secondary.main",
        overflow: "hidden",
        width: "100%",
      }}
    >
      {url ? (
        <Box
          alt=""
          component="img"
          src={url}
          sx={{ height: "100%", objectFit: "cover", width: "100%" }}
        />
      ) : (
        page + 1
      )}
    </ButtonBase>
  );
}
