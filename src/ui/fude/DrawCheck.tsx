/**
 * Dibujo libre de un carácter entero (sin corrección trazo a trazo) y comprobación con porcentaje de
 * parecido: se usa en 空書き, en el paso «ahora sin guía» y en los ejercicios de escribir en una palabra.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Stroke } from '../../core/content/schema.ts';
import { BOX, fromFlat, type Pt } from '../../core/stroke/index.ts';
import { PASS, scoreDrawing, type DrawingScore } from '../../core/stroke/drawing.ts';
import { t, type Key } from '../../i18n/index.ts';
import { Grid } from './TracePad.tsx';

export function DrawCheck({
  strokes,
  onResult,
  guide = false,
  threshold = PASS,
  big = false,
}: {
  strokes: Stroke[];
  /** se llama al comprobar; `passed` indica si se aprueba */
  onResult?: (r: DrawingScore, attempt: number) => void;
  guide?: boolean;
  threshold?: number;
  big?: boolean;
}) {
  const tpl = useMemo(() => strokes.map((s) => fromFlat(s.pts)), [strokes]);
  const svg = useRef<SVGSVGElement>(null);
  const [drawn, setDrawn] = useState<Pt[][]>([]);
  const [live, setLive] = useState<Pt[]>([]);
  const [res, setRes] = useState<DrawingScore | undefined>();
  const [attempt, setAttempt] = useState(0);
  const cur = useRef<Pt[] | null>(null);

  useEffect(() => {
    setDrawn([]);
    setRes(undefined);
    setAttempt(0);
  }, [strokes]);

  const toBox = (e: PointerEvent): Pt => {
    const r = svg.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * BOX, ((e.clientY - r.top) / r.height) * BOX];
  };
  const check = (list: Pt[][]) => {
    const r = scoreDrawing(list, tpl, { pass: threshold });
    const n = attempt + 1;
    setAttempt(n);
    setRes(r);
    onResult?.(r, n);
  };
  const down = (e: PointerEvent) => {
    if (res) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    cur.current = [toBox(e)];
    setLive(cur.current);
  };
  const move = (e: PointerEvent) => {
    if (!cur.current) return;
    for (const ce of e.getCoalescedEvents?.() ?? [e]) cur.current.push(toBox(ce));
    setLive([...cur.current]);
  };
  const up = () => {
    const pts = cur.current;
    cur.current = null;
    setLive([]);
    if (!pts) return;
    const next = [...drawn, pts];
    setDrawn(next);
    if (next.length >= tpl.length) setTimeout(() => check(next), 200);
  };
  const retry = () => {
    setDrawn([]);
    setRes(undefined);
  };

  const color = (i: number) => {
    if (!res) return undefined;
    const v = res.strokes[i]?.verdict;
    return v === 'ok' ? 'var(--ok)' : 'var(--bad)';
  };
  const pct = res ? Math.round(res.score * 100) : 0;
  const issues = res?.strokes.filter((s) => s.verdict !== 'ok') ?? [];

  return (
    <div>
      <div class="row" style={{ alignItems: 'flex-start', justifyContent: 'center', gap: 12 }}>
        <div class="pad-wrap" style={{ width: big ? 'min(100%, 420px)' : 'min(100%, 320px)' }}>
          <svg
            ref={svg}
            class="pad"
            viewBox={`0 0 ${BOX} ${BOX}`}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            role="img"
            aria-label={t('draw.pad')}
          >
            <Grid />
            {guide && strokes.map((s, i) => <path key={i} d={s.d} class="guide" opacity={0.18} />)}
            {drawn.map((p, i) => (
              <polyline
                key={i}
                points={p.map((q) => q.join(',')).join(' ')}
                class="done"
                style={color(i) ? { stroke: color(i) } : undefined}
              />
            ))}
            {live.length > 1 && <polyline points={live.map((q) => q.join(',')).join(' ')} class="live" />}
          </svg>
        </div>
        {res && !res.passed && (
          <svg
            class="pad model"
            viewBox={`0 0 ${BOX} ${BOX}`}
            aria-label={t('draw.model')}
            style={{ width: 96, height: 96 }}
          >
            {strokes.map((s, i) => (
              <path
                key={i}
                d={s.d}
                class="done"
                style={{ stroke: res.strokes[i]?.verdict === 'ok' ? 'var(--text)' : 'var(--bad)' }}
              />
            ))}
            {strokes.map((s, i) =>
              res.strokes[i]?.verdict !== 'ok' ? (
                <text key={`n${i}`} class="num" x={(s.pts[0] ?? 0) - 5} y={(s.pts[1] ?? 0) - 1}>
                  {i + 1}
                </text>
              ) : null,
            )}
          </svg>
        )}
      </div>

      {!res ? (
        <div class="row" style={{ justifyContent: 'center', marginTop: 10 }}>
          <span class="small muted">{t('draw.count', { n: drawn.length, total: tpl.length })}</span>
          <button
            type="button"
            class="btn ghost small"
            disabled={!drawn.length}
            onClick={() => setDrawn(drawn.slice(0, -1))}
          >
            ↶ {t('draw.undo')}
          </button>
          <button type="button" class="btn ghost small" disabled={!drawn.length} onClick={retry}>
            {t('common.clear')}
          </button>
          <button type="button" class="btn small" disabled={!drawn.length} onClick={() => check(drawn)}>
            {t('common.check')}
          </button>
        </div>
      ) : (
        <div class={`feedback ${res.passed ? 'ok' : 'bad'}`} role="status" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '1.6rem', fontWeight: 600 }}>{pct} %</div>
          <div>{res.passed ? t('draw.passed') : t('draw.failed', { n: Math.round(threshold * 100) })}</div>
          {res.countDiff !== 0 && (
            <div class="small">
              {t(res.countDiff > 0 ? 'draw.extra' : 'draw.fewer', { n: Math.abs(res.countDiff), total: tpl.length })}
            </div>
          )}
          {!res.passed &&
            issues
              .filter((s) => s.verdict !== 'missing')
              .slice(0, 3)
              .map((s) => (
                <div class="small" key={s.index}>
                  {t('draw.stroke', { n: s.index + 1 })}: {t(`draw.v.${s.verdict}` as Key)}
                </div>
              ))}
          {!res.passed && (
            <button type="button" class="btn small" style={{ marginTop: 8 }} onClick={retry}>
              {t('draw.again')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
