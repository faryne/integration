import type { MarkStatus } from "@/apis/av/joyu_marks.ts";

/** 夾在片子上的書籤：想看是玫瑰色燕尾，看過是米白色、圓底、有勾；形狀不同，分不出顏色也認得 */
export function Bookmark({ mark }: { mark: MarkStatus }) {
  return (
    <svg
      aria-hidden="true"
      className="bookmark"
      height="32"
      viewBox="0 0 14 32"
      width="14"
    >
      {mark === "want" ? (
        <path
          d="M.5 0h13v31L7 25 .5 31z"
          fill="var(--rib)"
          stroke="var(--rib-edge)"
        />
      ) : (
        <>
          <path
            d="M.5 0h13v24a6.500 6.500 0 0 1-13 0z"
            fill="var(--rib-seen)"
            stroke="var(--rib-seen-ink)"
          />
          <path
            d="M3.500 22l2.600 2.800 4.400-5.300"
            fill="none"
            stroke="var(--rib-seen-ink)"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.8"
          />
        </>
      )}
    </svg>
  );
}
