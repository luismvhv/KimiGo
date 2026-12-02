/** Reglas de exámenes (PLAN §5.5). Puro. */
export const COOLDOWN_MS = 24 * 3600 * 1000;

const ratio = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** Kana: ≥ 80 % lectura y ≥ 70 % escritura. */
export function kanaExamVerdict(read: number[], write: number[]) {
  const r = ratio(read);
  const w = ratio(write);
  return { read: r, write: w, passed: r >= 0.8 && w >= 0.7 };
}

/** Ascenso de escalón: total ≥ 80 % y cada destreza ≥ 70 %. */
export function starExamVerdict(bySkill: Record<string, number[]>) {
  const all = Object.values(bySkill).flat();
  const per = Object.fromEntries(Object.entries(bySkill).map(([k, v]) => [k, ratio(v)]));
  return { total: ratio(all), per, passed: ratio(all) >= 0.8 && Object.values(per).every((x) => x >= 0.7) };
}

/** Examen de 級: ≥ 80 % lectura y ≥ 70 % escritura. */
export const kyuVerdict = kanaExamVerdict;

export const canRetry = (lastFail: number | undefined, now = Date.now()) => !lastFail || now - lastFail >= COOLDOWN_MS;
