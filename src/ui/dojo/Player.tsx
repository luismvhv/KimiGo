/** Reproductor genérico de una secuencia de ejercicios (lección, repaso o examen). */
import { useState } from 'preact/hooks';
import type { Exercise } from '../../core/exercises/index.ts';
import { ExerciseView, type ExResult } from './ExerciseView.tsx';
import { t } from '../../i18n/index.ts';

export function Player({
  exercises,
  onResult,
  onEnd,
  onExit,
  exam = false,
}: {
  exercises: Exercise[];
  /** examen: sin pistas */
  exam?: boolean;
  onResult: (ex: Exercise, r: ExResult) => Promise<void> | void;
  onEnd: () => void;
  onExit: () => void;
}) {
  const [i, setI] = useState(0);
  const ex = exercises[i];
  if (!ex) return null;
  return (
    <div class="player">
      <div class="top">
        <button class="icon-btn" onClick={onExit} aria-label={t('common.close')}>
          ✕
        </button>
        <div class="bar" role="progressbar" aria-valuemin={0} aria-valuemax={exercises.length} aria-valuenow={i}>
          <i style={{ width: `${(i / exercises.length) * 100}%` }} />
        </div>
        <span class="small muted">
          {i + 1}/{exercises.length}
        </span>
      </div>
      <ExerciseView
        key={i}
        ex={ex}
        exam={exam}
        onDone={async (r) => {
          await onResult(ex, r);
          if (i + 1 >= exercises.length) onEnd();
          else setI(i + 1);
        }}
      />
    </div>
  );
}
