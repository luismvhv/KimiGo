/**
 * Pestaña «Traza»: ver el orden de trazos → calcar con corrección trazo a trazo → dibujarlo entero
 * sin guía hasta que se parezca lo suficiente. Al aprobar, el grafo entra en el SRS.
 */
import { useEffect, useState } from 'preact/hooks';
import type { Stroke } from '../../core/content/schema.ts';
import { db } from '../../db/index.ts';
import { graduateChar } from '../../app/learn.ts';
import { refresh, writing } from '../../app/store.ts';
import { t } from '../../i18n/index.ts';
import { StrokeAnimation, TracePad } from './TracePad.tsx';
import { DrawCheck } from './DrawCheck.tsx';

type Phase = 'watch' | 'guided' | 'free' | 'done';

export function GraphTrace({
  char,
  itemId,
  deck,
  strokes,
  onDone,
}: {
  char: string;
  itemId: string;
  deck: string;
  strokes: Stroke[];
  onDone: () => void;
}) {
  const known = writing.value.get(char)?.stage === 'done';
  const [phase, setPhase] = useState<Phase>('watch');
  const [replay, setReplay] = useState(0);
  useEffect(() => setPhase('watch'), [char]);

  const passed = async (score: number, attempts: number) => {
    await graduateChar(itemId, deck, score >= 0.9 && attempts === 1 ? 'good' : attempts <= 2 ? 'hard' : 'again');
    await db.writing.put({ char, stage: 'done', fails: attempts - 1, updated: Date.now() });
    await refresh();
    setPhase('done');
  };

  return (
    <div class="stack">
      <div class="stage-dots" aria-hidden="true">
        {(['watch', 'guided', 'free'] as Phase[]).map((p, i) => (
          <i
            key={p}
            class={phase === 'done' || ['watch', 'guided', 'free'].indexOf(phase) > i ? 'on' : phase === p ? 'cur' : ''}
          />
        ))}
      </div>
      {phase === 'watch' && (
        <>
          <p class="center small muted">{t('group.watch')}</p>
          <StrokeAnimation key={replay} strokes={strokes} />
          <div class="footer-actions">
            <button class="btn ghost" onClick={() => setReplay((r) => r + 1)}>
              {t('stage.replay')}
            </button>
            <button class="btn yolk" onClick={() => setPhase('guided')}>
              {t('group.practiceTrace')}
            </button>
          </div>
        </>
      )}
      {phase === 'guided' && (
        <>
          <p class="center">{t('group.guided')}</p>
          <TracePad strokes={strokes} guide="solid" mode="trace" maxHints={3} onDone={() => setPhase('free')} />
          {known && (
            <button class="btn ghost small" onClick={() => setPhase('free')}>
              {t('group.skipGuided')}
            </button>
          )}
        </>
      )}
      {phase === 'free' && (
        <>
          <p class="center">{t('group.free')}</p>
          <DrawCheck strokes={strokes} onResult={(r, n) => r.passed && void passed(r.score, n)} />
        </>
      )}
      {phase === 'done' && (
        <div class="center stack">
          <p class="feedback ok">✓ {t('draw.passed')}</p>
          <div class="row" style={{ justifyContent: 'center' }}>
            <button class="btn ghost" onClick={() => setPhase('free')}>
              {t('draw.again')}
            </button>
            <button class="btn yolk" onClick={onDone}>
              {t('common.continue')} →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
