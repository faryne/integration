/** 線條圖示；fill 的幾個（書籤、愛心、星星）用 filled 表示已選 */
const paths = {
  search:
    "M11 4.500a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM16 16l4.500 4.500",
  arrow: "M4 12h16M13.500 5.500L20 12l-6.500 6.500",
  back: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  up: "M5 15l7-7 7 7",
  down: "M5 9l7 7 7-7",
  plus: "M12 5v14M5 12h14",
  check: "M5 12.500l4.500 4.500L19 7.500",
  close: "M6 6l12 12M18 6L6 18",
  filter: "M4 7h16M7 12h10M10 17h4",
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z",
  bowl: "M3.500 12h17a8.500 7.500 0 0 1-17 0zM9 20.500h6M11 9l3-6.500M14.500 9l5-5.500",
  calendar: "M4 6.500h16V20H4zM4 11h16M8.500 3.500v5M15.500 3.500v5",
  person:
    "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.500 20.500c1-4 4-6 7.500-6s6.500 2 7.500 6",
  bookmark: "M6 4h12v16.500l-6-4.500-6 4.500z",
  heart:
    "M12 20S4 15 4 9.200A4.200 4.200 0 0 1 12 7.500 4.200 4.200 0 0 1 20 9.200C20 15 12 20 12 20z",
  star: "M12 3.500l2.600 5.400 5.900.800-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.800z",
  play: "M8 5.500v13l10.500-6.500z",
  undo: "M9 7L4.500 11.500 9 16M5 11.500h9a5 5 0 0 1 0 10h-3",
  sync: "M19.500 9A8 8 0 0 0 5 8M4.500 4v4.500H9M4.500 15A8 8 0 0 0 19 16M19.500 20v-4.500H15",
} as const;

export type IconName = keyof typeof paths;

export function Icon({
  name,
  size = 22,
  filled = false,
}: {
  name: IconName;
  size?: number;
  filled?: boolean;
}) {
  return (
    <svg
      aria-hidden="true"
      fill={filled ? "currentColor" : "none"}
      height={size}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.9"
      viewBox="0 0 24 24"
      width={size}
    >
      <path d={paths[name]} />
    </svg>
  );
}
