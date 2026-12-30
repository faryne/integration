/** 外盒停下來的三個角度：封面（微側，看得到厚度）、書背、封底 */
export const faces = [
  { label: "封面", angle: 28 },
  { label: "書背", angle: 90 },
  { label: "封底", angle: 192 },
] as const;

export type Face = (typeof faces)[number];

const FRONT = faces[0].angle;

/** 同一面在每一圈都有一個角度，挑離目前最近的，才不會繞遠路 */
export function nearestAngle(current: number, candidates: number[]) {
  let best = candidates[0];
  let distance = Infinity;
  const turn = Math.floor(current / 360);
  for (const candidate of candidates)
    for (let k = turn - 1; k <= turn + 1; k++) {
      const angle = candidate + 360 * k;
      if (Math.abs(angle - current) < distance) {
        distance = Math.abs(angle - current);
        best = angle;
      }
    }
  return best;
}

export const snapAngle = (current: number) =>
  nearestAngle(
    current,
    faces.map((face) => face.angle),
  );

export function faceAt(angle: number): Face {
  return faces.find(
    (face) => (((angle - face.angle) % 360) + 360) % 360 === 0,
  )!;
}

/** 反光的位置：轉動時光從封面上滑過去 */
export function glossOffset(angle: number) {
  const signed = ((((angle + 180) % 360) + 360) % 360) - 180;
  return Math.max(-190, Math.min(190, (FRONT - signed) * 2.4 + 60));
}
