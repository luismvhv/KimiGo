/**
 * Superficie de trazado (PLAN §9.2): Pointer Events con eventos coalescidos, coordenadas en la caja 109,
 * cuadrícula 田. La corrección la hace src/core/stroke (aquí solo se pinta y se cuenta).
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Stroke } from '../../core/content/schema.ts';
import { BOX, fromFlat, judgeStroke, type Pt, type StrokeResult } from '../../core/stroke/index.ts';
import { t } from '../../i18n/index.ts';

export type Guide = 'solid' | 'faint' | 'first' | 'none';

export interface PadResult {
  total: number;
  firstTryOk: number;
  hints: number;
  errors: StrokeResult[];
}

export function Grid() {
  return (
    <g class="grid">
      <line x1={BOX / 2} y1="0" x2={BOX / 2} y2={BOX} />
      <line x1="0" y1={BOX / 2} x2={BOX} y2={BOX / 2} />
    </g>
  );
}

/** Posición de los números de trazo: junto al inicio, apartándolos si se solapan. */
function labelPositions(strokes: Stroke[]): [number, number][] {
  const out: [number, number][] = [];
  for (const s of strokes) {
    let x = (s.pts[0] ?? 0) - 6;
    const y = (s.pts[1] ?? 0) - 1;
    for (let k = 0; k < 6 && out.some(([a, b]) => Math.abs(a - x) < 5 && Math.abs(b - y) < 6); k++) x -= 5;
    out.push([Math.max(1, x), Math.max(6, y)]);
  }
  return out;
}

/** Animación del orden de trazos (etapa a) con números de trazo. */
export function StrokeAnimation({
  strokes,
  speed = 1,
  onEnd,
  numbers = true,
}: {
  strokes: Stroke[];
  speed?: number;
  onEnd?: () => void;
  numbers?: boolean;
}) {
  const [shown, setShown] = useState(0);
  const [key, setKey] = useState(0);
  useEffect(() => {
    setShown(0);
    let i = 0;
    const tick = () => {
      i++;
      setShown(i);
      if (i < strokes.length) timer = setTimeout(tick, 650 / speed);
      else onEnd?.();
    };
    let timer = setTimeout(tick, 300);
    return () => clearTimeout(timer);
  }, [strokes, key]);
  return (
    <div class="pad-wrap" onClick={() => setKey((k) => k + 1)}>
      <svg class="pad" viewBox={`0 0 ${BOX} ${BOX}`} role="img" aria-label={t('stage.a')}>
        <Grid />
        {strokes.map((s, i) => (
          <path key={`g${i}`} d={s.d} class="guide" opacity={0.35} />
        ))}
        {strokes.slice(0, shown).map((s, i) => (
          <path
            key={`${key}-${i}`}
            d={s.d}
            class="anim"
            pathLength={1}
            style={{
              strokeDasharray: 1,
              strokeDashoffset: i === shown - 1 ? 1 : 0,
              animation: i === shown - 1 ? `draw ${0.55 / speed}s ease forwards` : 'none',
            }}
          />
        ))}
        {numbers &&
          labelPositions(strokes)
            .slice(0, shown)
            .map(([x, y], i) => (
              <text key={`n${i}`} class="num" x={x} y={y}>
                {i + 1}
              </text>
            ))}
      </svg>
      <style>{'@keyframes draw { to { stroke-dashoffset: 0; } }'}</style>
    </div>
  );
}

export function TracePad({
  strokes,
  guide,
  mode,
  onDone,
  hintsAllowed = true,
  maxHints = Infinity,
  correct = true,
}: {
  strokes: Stroke[];
  guide: Guide;
  mode: 'trace' | 'free';
  onDone: (r: PadResult) => void;
  hintsAllowed?: boolean;
  /** pistas disponibles (en Dōjō y repasos: 1 por pregunta) */
  maxHints?: number;
  /** false = modo 空書き: sin corrección */
  correct?: boolean;
}) {
  const tpl = useMemo(() => strokes.map((s) => fromFlat(s.pts)), [strokes]);
  const svg = useRef<SVGSVGElement>(null);
  const [done, setDone] = useState<number[]>([]);
  const [live, setLive] = useState<Pt[]>([]);
  const [free, setFree] = useState<Pt[][]>([]);
  const [msg, setMsg] = useState<{ text: string; kind: 'ok' | 'bad' } | undefined>();
  const [flash, setFlash] = useState<number | undefined>();
  const [animate, setAnimate] = useState<number | undefined>();
  const fails = useRef<number[]>([]);
  const stats = useRef<PadResult>({ total: strokes.length, firstTryOk: 0, hints: 0, errors: [] });
  const drawing = useRef<Pt[] | null>(null);
  const t0 = useRef(0);

  useEffect(() => {
    setDone([]);
    setFree([]);
    setMsg(undefined);
    fails.current = strokes.map(() => 0);
    stats.current = { total: strokes.length, firstTryOk: 0, hints: 0, errors: [] };
  }, [strokes]);

  const toBox = (e: PointerEvent): Pt => {
    const r = svg.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * BOX, ((e.clientY - r.top) / r.height) * BOX];
  };

  const down = (e: PointerEvent) => {
    if (correct && done.length >= strokes.length) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    drawing.current = [toBox(e)];
    t0.current = performance.now();
    setLive(drawing.current);
  };
  const move = (e: PointerEvent) => {
    if (!drawing.current) return;
    const evs = e.getCoalescedEvents?.() ?? [e];
    for (const ce of evs.length ? evs : [e]) drawing.current.push(toBox(ce));
    setLive([...drawing.current]);
  };
  const up = () => {
    const pts = drawing.current;
    drawing.current = null;
    setLive([]);
    if (!pts) return;
    if (!correct) {
      setFree((f) => [...f, pts]);
      return;
    }
    const idx = done.length;
    const res = judgeStroke(pts, tpl, idx, mode);
    if (res.kind === 'ok') {
      if (fails.current[idx] === 0) stats.current.firstTryOk++;
      const next = [...done, idx];
      setDone(next);
      setMsg(undefined);
      setAnimate(undefined);
      if (next.length === strokes.length) setTimeout(() => onDone({ ...stats.current }), 250);
    } else {
      fails.current[idx] = (fails.current[idx] ?? 0) + 1;
      stats.current.errors.push(res);
      setMsg({
        text: t(res.kind === 'order' ? 'stroke.order' : res.kind === 'direction' ? 'stroke.direction' : 'stroke.wrong'),
        kind: 'bad',
      });
      setFlash(idx);
      setTimeout(() => setFlash(undefined), 1800);
      if ((fails.current[idx] ?? 0) >= 3) setAnimate(idx);
    }
  };

  const [hintCount, setHintCount] = useState(0);
  const hint = () => {
    setHintCount((n) => n + 1);
    stats.current.hints++;
    const idx = done.length;
    fails.current[idx] = Math.max(1, fails.current[idx] ?? 0); // con pista ya no cuenta como «a la primera»
    setFlash(idx);
    setTimeout(() => setFlash(undefined), 1800);
  };

  const guideOpacity = guide === 'solid' ? 0.55 : guide === 'faint' ? 0.2 : 0;
  const next = done.length;
  const nextStroke = strokes[next];
  return (
    <div>
      <div class="pad-wrap">
        <svg
          ref={svg}
          class="pad"
          viewBox={`0 0 ${BOX} ${BOX}`}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          role="img"
          aria-label={t('ex.TRACE')}
        >
          <Grid />
          {guideOpacity > 0 && strokes.map((s, i) => <path key={i} d={s.d} class="guide" opacity={guideOpacity} />)}
          {guide === 'first' && strokes[0] && next === 0 && <path d={strokes[0].d} class="guide" opacity={0.3} />}
          {(guide === 'first' || guide === 'faint') && nextStroke && (
            <circle
              class="start"
              cx={nextStroke.pts[0]}
              cy={nextStroke.pts[1]}
              r={2.2}
              opacity={guide === 'faint' ? 0.8 : next === 0 ? 0.8 : 0}
            />
          )}
          {done.map((i) => (
            <path key={i} d={strokes[i]!.d} class="done" />
          ))}
          {free.map((p, i) => (
            <polyline key={i} points={p.map((q) => q.join(',')).join(' ')} class="done" />
          ))}
          {flash !== undefined && strokes[flash] && <path d={strokes[flash].d} class="flash" />}
          {animate !== undefined && strokes[animate] && (
            <path
              d={strokes[animate].d}
              class="anim"
              pathLength={1}
              style={{ strokeDasharray: 1, strokeDashoffset: 1, animation: 'draw 0.8s ease forwards', opacity: 0.6 }}
            />
          )}
          {live.length > 1 && <polyline points={live.map((q) => q.join(',')).join(' ')} class="live" />}
        </svg>
        <style>{'@keyframes draw { to { stroke-dashoffset: 0; } }'}</style>
      </div>
      <div class="row" style={{ justifyContent: 'center', marginTop: 10, minHeight: 44 }}>
        {correct && <span class="small muted">{t('fude.learned', { n: done.length, total: strokes.length })}</span>}
        {msg && (
          <span class={`pill ${msg.kind === 'bad' ? '' : 'yolk'}`} role="status">
            {msg.text}
          </span>
        )}
        <span class="spacer" />
        {correct && hintsAllowed && hintCount < maxHints && done.length < strokes.length && (
          <button type="button" class="btn ghost small" onClick={hint}>
            {t('common.hint')}
          </button>
        )}
        {!correct && (
          <button type="button" class="btn ghost small" onClick={() => setFree([])}>
            {t('common.clear')}
          </button>
        )}
      </div>
    </div>
  );
}
