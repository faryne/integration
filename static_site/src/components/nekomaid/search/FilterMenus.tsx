import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { ButtonBase, Menu, MenuItem, Stack } from "@mui/material";
import { useRef } from "react";

/** 其中一個下拉選單；options 的空值代表「全部」 */
export interface FilterMenu<Field extends string> {
  field: Field;
  label: string;
  options: { label: string; value: string }[];
  value: string;
}

/** 打開中的選單；"tag" 是 tag 選單 */
export type OpenMenu<Field extends string> = Field | "tag" | null;

/**
 * 一排下拉選單：分級、來源、型態與 tag。放不下時左右滑。
 * 打開中的選單由外層記住，App 才能用返回鍵關掉。手機版網頁與 App 共用。
 */
export function FilterMenus<Field extends string>({
  menus,
  open,
  tagCount,
  gutter = 0,
  onOpen,
  onSelect,
}: {
  menus: FilterMenu<Field>[];
  open: OpenMenu<Field>;
  /** 包含與不包含的 tag 一共幾個 */
  tagCount: number;
  /** 左右留白；捲動時內容可以滑到畫面邊緣 */
  gutter?: number;
  onOpen: (menu: OpenMenu<Field>) => void;
  onSelect: (field: Field, value: string) => void;
}) {
  const row = useRef<HTMLDivElement>(null);
  const button = (
    field: Field | "tag",
    label: string,
    selectedColor: string | undefined,
    popup: "dialog" | "menu",
  ) => (
    <ButtonBase
      aria-expanded={open === field}
      aria-haspopup={popup}
      data-field={field}
      key={field}
      onClick={() => onOpen(field)}
      sx={{
        bgcolor: selectedColor ?? "background.paper",
        border: 1,
        borderColor: selectedColor ?? "divider",
        borderRadius: "20px",
        color: selectedColor ? "#fff" : "text.primary",
        flex: "none",
        fontFamily: "inherit",
        fontSize: 14,
        fontWeight: 500,
        gap: 0.5,
        height: 40,
        pl: 1.75,
        pr: 1.25,
        "&.Mui-focusVisible": { outline: "2px solid", outlineOffset: -4 },
      }}
    >
      {label}
      <ExpandMoreIcon sx={{ fontSize: 18 }} />
    </ButtonBase>
  );

  const current = menus.find(({ field }) => field === open);
  return (
    <Stack
      direction="row"
      ref={row}
      spacing={1}
      sx={{
        overflowX: "auto",
        px: gutter,
        scrollbarWidth: "none",
        "&::-webkit-scrollbar": { display: "none" },
      }}
    >
      {menus.map(({ field, label, options, value }) =>
        button(
          field,
          (value && options.find((option) => option.value === value)?.label) ||
            label,
          value ? "text.primary" : undefined,
          "menu",
        ),
      )}
      {button(
        "tag",
        tagCount ? `tag ${tagCount}` : "tag",
        tagCount ? "primary.main" : undefined,
        "dialog",
      )}
      <Menu
        anchorEl={() =>
          row.current?.querySelector(`[data-field="${open}"]`) ?? row.current!
        }
        onClose={() => onOpen(null)}
        open={Boolean(current)}
        slotProps={{
          list: { "aria-label": current?.label },
          paper: { sx: { borderRadius: "16px", minWidth: 168, mt: 0.75 } },
        }}
      >
        {current?.options.map((option) => (
          <MenuItem
            key={option.value}
            onClick={() => {
              onOpen(null);
              onSelect(current.field, option.value);
            }}
            selected={option.value === current.value}
            sx={{ minHeight: 48 }}
          >
            {option.label}
          </MenuItem>
        ))}
      </Menu>
    </Stack>
  );
}
