import { ButtonBase } from "@mui/material";

/** 圓角選項按鈕；篩選條件與標籤共用 */
export function PillChip({
  label,
  selected,
  disabled,
  onClick,
}: {
  label: string;
  /** 有值時是可切換的選項；標籤這類單純的連結不傳 */
  selected?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <ButtonBase
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      sx={{
        bgcolor: selected ? "text.primary" : "background.paper",
        border: 1,
        borderColor: selected ? "text.primary" : "divider",
        borderRadius: 5,
        color: selected ? "background.paper" : "text.primary",
        flex: "none",
        fontSize: 14,
        fontWeight: 500,
        height: 40,
        maxWidth: "100%",
        opacity: disabled ? 0.45 : 1,
        px: 1.75,
      }}
    >
      {label}
    </ButtonBase>
  );
}
