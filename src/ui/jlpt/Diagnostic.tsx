/**
 * Prueba de nivel (KG-09): 15 preguntas (kana · N5 · N4), sin tiempo, con «No lo sé» para no
 * adivinar. Recomienda por dónde empezar y, si ya se domina el N5, abre el simulacro.
 */
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { DiagQuestion } from '../../core/content/schema.ts';
import { optionOrder, placeLevel, type DiagAnswer, type Placement } from '../../core/jlpt/index.ts';
import { loadJlptN5 } from '../../app/data.ts';
import { profile, saveProfile } from '../../app/store.ts';
import { g, t, type Key } from '../../i18n/index.ts';
import { go } from '../shared/router.ts';
import { JText } from './JText.tsx';

const NEXT: Record<Placement, { href: string; key: Key }[]> = {
  start: [
    { href: '#/fude', key: 'placement.cta.fude' },
    { href: '#/dojo/jlpt/N5', key: 'placement.cta.route' },
  ],
  kanaDone: [{ href: '#/dojo/jlpt/N5', key: 'placement.cta.route' }],
  n5Review: [
    { href: '#/dojo/N5', key: 'placement.cta.lessons' },
    { href: '#/dojo/jlpt/N5', key: 'placement.cta.route' },
  ],
  n5Ready: [
    { href: '#/dojo/jlpt/N5/mock', key: 'placement.cta.mock' },
    { href: '#/dojo/jlpt/N5', key: 'placement.cta.route' },
  ],
  aboveN5: [
    { href: '#/dojo/jlpt/N5/mock', key: 'placement.cta.mock' },
    { href: '#/dojo/jlpt', key: 'placement.cta.levels' },
  ],
};

export function Diagnostic() {
  const [qs, setQs] = useState<DiagQuestion[] | undefined>();
  const [i, setI] = useState(0);
  const [res, setRes] = useState<DiagAnswer[]>([]);
  const [done, setDone] = useState<Placement | undefined>();
  const seed = useMemo(() => Date.now() % 100000, []);
  useEffect(() => void loadJlptN5().then((p) => setQs(p.diagnostic)), []);
  if (!qs) return <p class="muted">{t('common.loading')}</p>;

  const answer = async (correct: boolean) => {
    const q = qs[i]!;
    const next = [...res, { band: q.band, correct }];
    setRes(next);
    if (i + 1 < qs.length) return setI(i + 1);
    const { placement } = placeLevel(next);
    await saveProfile({ jlpt: { ...profile.value?.jlpt, placement, placedAt: Date.now() } });
    setDone(placement);
  };

  if (done) {
    const { rates } = placeLevel(res);
    return (
      <div class="stack">
        <div class="card center">
          <div style={{ fontSize: '2.2rem' }} aria-hidden="true">
            🧭
          </div>
          <div class="small muted">{t('diag.result')}</div>
          <h1 style={{ margin: '4px 0' }}>{t(`placement.${done}.title` as Key)}</h1>
          <p style={{ margin: 0 }}>{t(`placement.${done}.text` as Key)}</p>
        </div>
        <div class="card skill-bars">
          {(['kana', 'n5', 'n4'] as const).map((b) => (
            <div class="skill-bar" key={b}>
              <div class="row" style={{ justifyContent: 'space-between' }}>
                <span>{t(`diag.band.${b}` as Key)}</span>
                <b>{Math.round(rates[b] * 100)} %</b>
              </div>
              <div class="bar">
                <i style={{ width: `${rates[b] * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
        <div class="stack">
          {NEXT[done].map((n, k) => (
            <a key={n.href} class={`btn ${k === 0 ? 'yolk' : 'ghost'}`} href={n.href}>
              {t(n.key)}
            </a>
          ))}
        </div>
      </div>
    );
  }

  const q = qs[i]!;
  const order = optionOrder(q.options, seed + i * 13);
  return (
    <div class="stack">
      <div class="row">
        <button class="icon-btn" onClick={() => go('/dojo/jlpt')} aria-label={t('common.back')}>
          ✕
        </button>
        <div class="bar" style={{ flex: 1 }} role="progressbar" aria-valuenow={i} aria-valuemax={qs.length}>
          <i style={{ width: `${(i / qs.length) * 100}%` }} />
        </div>
        <span class="small muted">
          {i + 1}/{qs.length}
        </span>
      </div>
      {i === 0 && <p class="small muted">{t('diag.intro')}</p>}
      <div class="small muted">{g(q.ask)}</div>
      <div class="mock-q big-q">
        <JText text={q.q} block />
      </div>
      <div class="mock-opts">
        {order.map((o) => (
          <button key={`${q.id}-${o}`} class="mock-opt" onClick={() => void answer(o === 0)}>
            <JText text={q.options[o]!} />
          </button>
        ))}
      </div>
      <button class="btn ghost small" onClick={() => void answer(false)}>
        {t('diag.dontKnow')}
      </button>
    </div>
  );
}
