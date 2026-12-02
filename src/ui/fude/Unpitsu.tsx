/** 運筆: calentamiento de trazos básicos (rectas, curvas, とめ・はね・はらい) antes de las letras. */
import { useState } from 'preact/hooks';
import type { Stroke } from '../../core/content/schema.ts';
import { N } from '../../core/stroke/index.ts';
import { TracePad } from './TracePad.tsx';
import { t } from '../../i18n/index.ts';
import { go } from '../shared/router.ts';

function stroke(f: (u: number) => [number, number]): Stroke {
  const pts: number[] = [];
  for (let i = 0; i < N; i++) pts.push(...f(i / (N - 1)).map((v) => Math.round(v * 10) / 10));
  const d =
    'M' +
    pts
      .reduce<string[]>((acc, v, i) => (i % 2 ? ((acc[acc.length - 1] += ',' + v), acc) : [...acc, String(v)]), [])
      .join(' L');
  return { d, pts };
}

const DRILLS: { name: string; strokes: Stroke[] }[] = [
  { name: '一 横', strokes: [stroke((u) => [20 + 70 * u, 54])] },
  { name: '丨 縦', strokes: [stroke((u) => [54, 18 + 72 * u])] },
  { name: '丿 はらい', strokes: [stroke((u) => [70 - 40 * u, 20 + 70 * u - 10 * u * u])] },
  { name: '㇏ はらい', strokes: [stroke((u) => [30 + 50 * u, 25 + 60 * u + 5 * u * u])] },
  {
    name: '亅 はね',
    strokes: [
      stroke((u) =>
        u < 0.85 ? [60, 15 + 80 * (u / 0.85)] : [60 - 14 * ((u - 0.85) / 0.15), 95 - 8 * ((u - 0.85) / 0.15)],
      ),
    ],
  },
  {
    name: '○ 曲線',
    strokes: [stroke((u) => [54 + 32 * Math.sin(u * 2 * Math.PI * 0.95), 54 - 32 * Math.cos(u * 2 * Math.PI * 0.95)])],
  },
  { name: '十', strokes: [stroke((u) => [20 + 70 * u, 50]), stroke((u) => [54, 15 + 78 * u])] },
];

export function Unpitsu() {
  const [i, setI] = useState(0);
  const d = DRILLS[i]!;
  return (
    <div class="stack">
      <div class="row">
        <button class="btn ghost small" onClick={() => go('/fude')}>
          ← {t('nav.fude')}
        </button>
        <span class="spacer" />
        <span class="pill">
          {i + 1} / {DRILLS.length}
        </span>
      </div>
      <h1 class="brush">運筆 · {d.name}</h1>
      <div class="card">
        <TracePad
          key={i}
          strokes={d.strokes}
          guide="solid"
          mode="trace"
          onDone={() => setTimeout(() => (i + 1 < DRILLS.length ? setI(i + 1) : go('/fude')), 400)}
        />
      </div>
    </div>
  );
}
