/** 篩選可以單獨選的罩杯；再大的人很少，合成一個選項，要單獨找就用打的 */
export const cupOptions = [
  ...[..."ABCDEFGHIJ"].map((cup) => ({ label: cup, cups: [cup] })),
  { label: "K 以上", cups: [..."KLMNOPQRSTUVWXYZ"] },
];

/** 選項整組都在條件裡才算選到 */
export const hasCups = (cups: string[], option: string[]) =>
  option.every((cup) => cups.includes(cup));

/** 把打的字拆成罩杯，中間有沒有逗號都可以；AA、AAA 算一個 */
export const parseCups = (text: string) => [
  ...new Set(text.toUpperCase().match(/A{1,3}|[B-Z]/g)),
];

/** 選項沒有涵蓋的罩杯，也就是自己打的 */
export function typedCups(cups: string[]) {
  const picked = cupOptions
    .filter((option) => hasCups(cups, option.cups))
    .flatMap((option) => option.cups);
  return cups.filter((cup) => !picked.includes(cup));
}

/** 條件的顯示文字，例如「D、K 以上 罩杯」 */
export const cupsText = (cups: string[]) =>
  `${[
    ...cupOptions
      .filter((option) => hasCups(cups, option.cups))
      .map(({ label }) => label),
    ...typedCups(cups),
  ].join("、")} 罩杯`;
