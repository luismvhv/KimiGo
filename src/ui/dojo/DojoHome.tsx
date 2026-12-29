/**
 * Dōjō 道場 (KG-09): tres maneras de entrenar, combinables.
 *  1. Reto personal: una meta con fecha (la ruta de temas en el orden que pide la meta).
 *  2. Exámenes oficiales: rutas del JLPT con simulacro final.
 *  3. Tema a medida: lecciones generadas con IA sobre cualquier situación.
 * El modo principal es el que se propone primero; los tres se pueden usar a la vez.
 */
import { useEffect, useState } from 'preact/hooks';
import { GOAL_SPEC } from '../../core/challenge/index.ts';
import type { DojoMode } from '../../db/index.ts';
import { profile, saveProfile, themeProgress } from '../../app/store.ts';
import { aiLessons } from '../../app/ai.ts';
import { t, type Key } from '../../i18n/index.ts';

const DAY = 86400000;
const MODES: { id: DojoMode; href: string; icon: string }[] = [
  { id: 'challenge', href: '#/dojo/reto', icon: '🎯' },
  { id: 'exams', href: '#/dojo/jlpt', icon: '📜' },
  { id: 'ai', href: '#/dojo/ia', icon: '✨' },
];

function status(id: DojoMode, aiCount: number): string {
  const p = profile.value;
  if (!p) return '';
  if (id === 'challenge') {
    if (!p.challenge) return t('mode.challenge.empty');
    const days = Math.max(0, Math.round((new Date(p.targetDate).getTime() - Date.now()) / DAY));
    const goal =
      p.challenge.goal === 'custom' && p.challenge.custom
        ? p.challenge.custom
        : t(`goal.${p.challenge.goal}.title` as Key);
    return `${GOAL_SPEC[p.challenge.goal].emoji} ${goal} · ${t('mode.daysLeft', { n: days })}`;
  }
  if (id === 'exams') {
    const n5 = themeProgress.value.get('N5');
    return n5 ? t('mode.exams.progress', { n: n5.lessonsDone.length }) : t('mode.exams.empty');
  }
  return aiCount ? t('mode.ai.count', { n: aiCount }) : t('mode.ai.empty');
}

export function DojoHome() {
  const [aiCount, setAiCount] = useState(0);
  useEffect(() => void aiLessons().then((xs) => setAiCount(xs.length)), []);
  const main = profile.value?.dojoMode ?? 'challenge';
  const ordered = [...MODES].sort((a, b) => Number(b.id === main) - Number(a.id === main));
  return (
    <div class="stack">
      <h1>{t('dojo.home.title')}</h1>
      <p class="muted" style={{ marginTop: -6 }}>
        {t('dojo.home.intro')}
      </p>
      <div class="list modes">
        {ordered.map((m) => (
          <div key={m.id} class={`card mode-card ${m.id === main ? 'main' : ''}`}>
            <a class="mode-link" href={m.href}>
              <span class="mode-ico" aria-hidden="true">
                {m.icon}
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span class="row" style={{ gap: 8 }}>
                  <b>{t(`mode.${m.id}.title` as Key)}</b>
                  {m.id === main && <span class="pill yolk small">{t('mode.main')}</span>}
                </span>
                <span class="s">{t(`mode.${m.id}.desc` as Key)}</span>
                <span class="status">{status(m.id, aiCount)}</span>
              </span>
              <span aria-hidden="true">→</span>
            </a>
            {m.id !== main && (
              <button class="btn ghost small" onClick={() => void saveProfile({ dojoMode: m.id })}>
                {t('mode.makeMain')}
              </button>
            )}
          </div>
        ))}
      </div>
      <p class="small muted">{t('mode.combine')}</p>
    </div>
  );
}
