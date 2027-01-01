import AddIcon from "@mui/icons-material/Add";
import BlockIcon from "@mui/icons-material/Block";
import CheckIcon from "@mui/icons-material/Check";
import { ButtonBase, Stack } from "@mui/material";

import type { TagState } from "./searchConditions.ts";

/** 一個 tag 的「包含」與「不包含」，再按一次取消 */
export function TagStateButtons({
  state,
  tag,
  canInclude,
  canExclude,
  onChange,
}: {
  state: TagState;
  tag: string;
  /** 已達數量上限時不能再加 */
  canInclude: boolean;
  canExclude: boolean;
  onChange: (state: TagState) => void;
}) {
  const button = (
    target: "include" | "exclude",
    label: string,
    color: string,
    icon: React.ReactNode,
    enabled: boolean,
  ) => {
    const selected = state === target;
    return (
      <ButtonBase
        aria-label={`${label} ${tag}`}
        aria-pressed={selected}
        disabled={!selected && !enabled}
        onClick={() => onChange(selected ? "none" : target)}
        sx={{
          bgcolor: selected ? color : "background.paper",
          border: 1,
          borderColor: selected ? color : "divider",
          borderRadius: "22px",
          color: selected ? "#fff" : "text.secondary",
          fontFamily: "inherit",
          fontSize: 14,
          fontWeight: 500,
          gap: 0.5,
          height: 44,
          px: 1.5,
          whiteSpace: "nowrap",
          "&.Mui-disabled": { opacity: 0.45 },
          "&.Mui-focusVisible": { outline: "2px solid", outlineOffset: 2 },
        }}
      >
        {icon}
        {label}
      </ButtonBase>
    );
  };
  return (
    <Stack direction="row" spacing={0.75} sx={{ flex: "none" }}>
      {button(
        "include",
        "包含",
        "primary.main",
        state === "include" ? (
          <CheckIcon sx={{ fontSize: 16 }} />
        ) : (
          <AddIcon sx={{ fontSize: 16 }} />
        ),
        canInclude,
      )}
      {button(
        "exclude",
        "不包含",
        "text.primary",
        <BlockIcon sx={{ fontSize: 16 }} />,
        canExclude,
      )}
    </Stack>
  );
}
