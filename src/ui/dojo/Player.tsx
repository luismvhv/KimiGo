/**
 * Reproductor genérico de una secuencia de ejercicios (lección, repaso o examen).
 * KG-10: fuera de los exámenes se puede volver a los pasos ya respondidos para revisarlos en solo
 * lectura. Revisar no llama a onResult: no cambia la nota, la racha ni el registro de aciertos, y el
 * paso actual se queda montado (oculto) para no perder lo que estuvieras respondiendo.
 */
import { useState } from 'preact/hooks';
import type { Exercise } from '../../core/exercises/index.ts';
import { ExerciseView, type ExResult } from './ExerciseView.tsx';
import { stopSpeaking } from '../../engines/tts/index.ts';
import { t } from '../../i18n/index.ts';

export function Player({
  exercises,
  onResult,
  onEnd,
  onExit,
  exam = false,
}: {
  exercises: Exercise[];
  /** examen: sin pistas ni vuelta atrás */
  exam?: boolean;
  onResult: (ex: Exercise, r: ExResult) => Promise<void> | void;
  onEnd: () => void;
  onExit: () => void;
}) {
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<ExResult[]>([]);
  /** paso que se está revisando (undefined: el actual) */
  const [view, setView] = useState<number | undefined>();
  const ex = exercises[i];
  if (!ex) return null;
  const canGoBack = !exam && (view ?? i) > 0;
  const show = (n: number | undefined) => {
    stopSpeaking();
    setView(n);
  };
  const back = () => show((view ?? i) - 1);
  const past = view !== undefined ? exercises[view] : undefined;

  return (
    <div class="player">
      <div class="top">
        <button class="icon-btn" onClick={onExit} aria-label={t('common.close')}>
          ✕
        </button>
        {!exam && (
          <button
            class="icon-btn"
            onClick={back}
            disabled={!canGoBack}
            aria-label={t('player.prev')}
            title={t('player.prev')}
          >
            ‹
          </button>
        )}
        <div class="bar" role="progressbar" aria-valuemin={0} aria-valuemax={exercises.length} aria-valuenow={i}>
          <i style={{ width: `${(i / exercises.length) * 100}%` }} />
        </div>
        <span class="small muted">
          {(view ?? i) + 1}/{exercises.length}
        </span>
      </div>

      {past && view !== undefined && (
        <>
          <div class="review-bar" role="status">
            <span class="small">
              👁 <b>{t('player.reviewing')}</b> · {t('player.readOnly')}
            </span>
            <div class="row" style={{ gap: 6 }}>
              {view + 1 < i && (
                <button class="btn ghost small" onClick={() => show(view + 1)}>
                  {t('player.next')} ›
                </button>
              )}
              <button class="btn small" onClick={() => show(undefined)}>
                {t('player.current')} ↩
              </button>
            </div>
          </div>
          <div class="player-step review-step">
            <ExerciseView key={`r${view}`} ex={past} review={answers[view]} onDone={() => undefined} />
          </div>
        </>
      )}

      <div class="player-step" hidden={view !== undefined}>
        <ExerciseView
          key={i}
          ex={ex}
          exam={exam}
          onDone={async (r) => {
            await onResult(ex, r);
            setAnswers((a) => [...a.slice(0, i), r]);
            if (i + 1 >= exercises.length) onEnd();
            else setI(i + 1);
          }}
        />
      </div>
    </div>
  );
}
