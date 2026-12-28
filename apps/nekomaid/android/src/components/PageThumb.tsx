import { Box, ButtonBase, CircularProgress } from "@mui/material";

/** 頁面總覽的一格。API 沒有每一張的縮圖，所以是縮小的原圖；還沒輪到或載入失敗時顯示頁碼 */
export function PageThumb({
  url,
  status,
  page,
  active,
  onClick,
  onSettle,
}: {
  url: string;
  status: "waiting" | "loading" | "loaded" | "failed";
  page: number;
  active: boolean;
  onClick: () => void;
  onSettle: (result: "loaded" | "failed") => void;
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
      {(status === "waiting" || status === "failed") && page + 1}
      {status === "loading" && <CircularProgress color="inherit" size={24} />}
      {(status === "loading" || status === "loaded") && (
        <Box
          alt=""
          component="img"
          decoding="async"
          onError={() => onSettle("failed")}
          onLoad={() => onSettle("loaded")}
          src={url}
          sx={{
            height: "100%",
            inset: 0,
            objectFit: "cover",
            opacity: status === "loaded" ? 1 : 0,
            position: "absolute",
            width: "100%",
          }}
        />
      )}
    </ButtonBase>
  );
}
