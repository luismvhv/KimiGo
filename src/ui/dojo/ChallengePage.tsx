/**
 * Reto personal (KG-09, tipo 1): meta + fecha + tiempo diario → ¿es realista? y la ruta de temas
 * ordenada para esa meta. Al guardarlo, la fecha y los minutos alimentan el ritmo de «Hoy».
 */
import { useEffect, useState } from 'preact/hooks';
import { GOALS, GOAL_SPEC, monthsFrom, planChallenge, type GoalId } from '../../core/challenge/index.ts';
import { cards, profile, saveProfile } from '../../app/store.ts';
import { paceToday } from '../../app/stats.ts';
import { learnedKanji, learnedWords } from '../../app/stats.ts';
import { t, type Key } from '../../i18n/index.ts';
import { go } from '../shared/router.ts';
import { toast } from '../shared/Toast.tsx';
import { ThemeRoute } from './ThemeRoute.tsx';

const MINUTES = [15, 30, 45, 60, 90, 120, 150];
const DAY = 86400000;

const goalName = (goal: GoalId, custom?: string) =>
  goal === 'custom' && custom ? custom : t(`goal.${goal}.title` as Key);

export function ChallengePage() {
  const p = profile.value;
  const [editing, setEditing] = useState(false);
  if (!p) return <p class="muted">{t('common.loading')}</p>;
  if (editing) return <ChallengeSetup onDone={() => setEditing(false)} canCancel />;
  return p.challenge ? (
    <ChallengeView onEdit={() => setEditing(true)} />
  ) : (
    <ChallengeIntro onStart={() => setEditing(true)} />
  );
}

/** Sin meta todavía: invitación a definirla y, mientras tanto, la ruta de viaje de siempre. */
function ChallengeIntro({ onStart }: { onStart: () => void }) {
  return (
    <div class="stack">
      <BackToDojo />
      <div class="card stack">
        <div class="row">
          <span style={{ fontSize: '2.2rem' }} aria-hidden="true">
            🎯
          </span>
          <div style={{ flex: 1 }}>
            <h1 style={{ margin: 0 }}>{t('mode.challenge.title')}</h1>
            <p class="muted" style={{ margin: 0 }}>
              {t('challenge.intro.text')}
            </p>
          </div>
        </div>
        <button class="btn yolk" onClick={onStart}>
          {t('challenge.intro.cta')}
        </button>
      </div>
      <h2 style={{ marginBottom: 0 }}>{t('challenge.route')}</h2>
      <p class="small muted" style={{ margin: 0 }}>
        {t('challenge.intro.route')}
      </p>
      <ThemeRoute order={GOAL_SPEC.travel.themes} />
    </div>
  );
}

function BackToDojo() {
  return (
    <button class="btn ghost small" onClick={() => go('/dojo')}>
      ← {t('nav.dojo')}
    </button>
  );
}

function ChallengeSetup({ onDone, canCancel }: { onDone: () => void; canCancel: boolean }) {
  const p = profile.value!;
  const now = new Date();
  const [goal, setGoal] = useState<GoalId>(p.challenge?.goal ?? 'travel');
  const [custom, setCustom] = useState(p.challenge?.custom ?? '');
  const [date, setDate] = useState(p.challenge ? p.targetDate : monthsFrom(now, 6));
  const [minutes, setMinutes] = useState(p.dailyMinutes);
  const [perWeek, setPerWeek] = useState(p.studyDaysPerWeek);
  const plan = planChallenge({ goal, now, targetDate: date, dailyMinutes: minutes, studyDaysPerWeek: perWeek });
  const spec = GOAL_SPEC[goal];
  const tooSoon = new Date(date).getTime() - now.getTime() < 14 * DAY;

  const save = async () => {
    if (goal === 'custom' && !custom.trim()) return toast(t('challenge.customMissing'));
    await saveProfile({
      challenge: { goal, custom: goal === 'custom' ? custom.trim() : undefined, createdAt: Date.now() },
      targetDate: date,
      dailyMinutes: minutes,
      studyDaysPerWeek: perWeek,
      targets: spec.targets,
      dojoMode: p.dojoMode ?? 'challenge',
    });
    toast(t('challenge.saved'));
    onDone();
  };

  return (
    <div class="stack">
      <BackToDojo />
      <h1 style={{ margin: 0 }}>{t('mode.challenge.title')}</h1>
      <p class="muted" style={{ margin: 0 }}>
        {t('challenge.intro')}
      </p>

      <div class="card stack">
        <h3 style={{ margin: 0 }}>1 · {t('challenge.goal')}</h3>
        <div class="goal-grid" role="radiogroup" aria-label={t('challenge.goal')}>
          {GOALS.map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={goal === id}
              class={`goal ${goal === id ? 'on' : ''}`}
              onClick={() => setGoal(id)}
            >
              <span class="e" aria-hidden="true">
                {GOAL_SPEC[id].emoji}
              </span>
              <b>{t(`goal.${id}.title` as Key)}</b>
              <small>{t(`goal.${id}.desc` as Key)}</small>
            </button>
          ))}
        </div>
        {goal === 'custom' && (
          <label class="field">
            <span>{t('challenge.customLabel')}</span>
            <input
              value={custom}
              maxLength={80}
              placeholder={t('challenge.customPlaceholder')}
              onInput={(e) => setCustom((e.target as HTMLInputElement).value)}
            />
          </label>
        )}
        <p class="small muted" style={{ margin: 0 }}>
          {t('challenge.level', { cefr: spec.cefr, jlpt: spec.jlpt, lo: spec.hours[0], hi: spec.hours[1] })}
        </p>
      </div>

      <div class="card stack">
        <h3 style={{ margin: 0 }}>2 · {t('challenge.when')}</h3>
        <div class="row">
          {[3, 6, 12].map((m) => (
            <button
              key={m}
              type="button"
              class={`opt-chip ${date === monthsFrom(now, m) ? 'on' : ''}`}
              onClick={() => setDate(monthsFrom(now, m))}
            >
              {t('challenge.months', { n: m })}
            </button>
          ))}
          <input
            type="date"
            aria-label={t('challenge.when')}
            value={date}
            min={new Date(now.getTime() + DAY).toISOString().slice(0, 10)}
            onInput={(e) => (e.target as HTMLInputElement).value && setDate((e.target as HTMLInputElement).value)}
          />
        </div>
      </div>

      <div class="card stack">
        <h3 style={{ margin: 0 }}>3 · {t('challenge.time')}</h3>
        <div class="row" role="radiogroup" aria-label={t('challenge.time')}>
          {MINUTES.map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={minutes === m}
              class={`opt-chip ${minutes === m ? 'on' : ''}`}
              onClick={() => setMinutes(m)}
            >
              {m < 60 ? `${m} min` : `${m / 60} h`}
            </button>
          ))}
        </div>
        <label class="field">
          <span>{t('challenge.perWeek', { n: perWeek })}</span>
          <input
            type="range"
            min={3}
            max={7}
            value={perWeek}
            onInput={(e) => setPerWeek(Number((e.target as HTMLInputElement).value))}
          />
        </label>
        <p class="small muted" style={{ margin: 0 }}>
          {t('challenge.timeHelp')}
        </p>
      </div>

      <div class={`card verdict ${plan.verdict}`} role="status" aria-live="polite">
        <b>{t(`verdict.${plan.verdict}` as Key)}</b>
        <p style={{ margin: '6px 0 0' }}>
          {t('challenge.hours', {
            have: plan.hoursAvailable,
            days: plan.studyDays,
            lo: plan.hoursNeeded[0],
            hi: plan.hoursNeeded[1],
          })}
        </p>
        {(plan.verdict === 'demanding' || plan.verdict === 'tooAmbitious') && (
          <div class="row" style={{ marginTop: 8 }}>
            {plan.minutesNeeded <= 300 && (
              <button type="button" class="btn small" onClick={() => setMinutes(plan.minutesNeeded)}>
                {t('challenge.fixMinutes', { n: plan.minutesNeeded })}
              </button>
            )}
            <button type="button" class="btn ghost small" onClick={() => setDate(plan.dateNeeded)}>
              {t('challenge.fixDate', { d: new Date(plan.dateNeeded).toLocaleDateString() })}
            </button>
          </div>
        )}
        {tooSoon && <p class="small">{t('challenge.tooSoon')}</p>}
      </div>

      <div class="footer-actions">
        {canCancel && (
          <button class="btn ghost" onClick={onDone}>
            {t('common.cancel')}
          </button>
        )}
        <button class="btn yolk" onClick={() => void save()}>
          {p.challenge ? t('challenge.update') : t('challenge.start')}
        </button>
      </div>
    </div>
  );
}

function ChallengeView({ onEdit }: { onEdit: () => void }) {
  const p = profile.value!;
  const ch = p.challenge!;
  const spec = GOAL_SPEC[ch.goal];
  const [ahead, setAhead] = useState<number | undefined>();
  const all = [...cards.value.values()];
  useEffect(() => void paceToday(p, all).then((r) => setAhead(r.ahead)), [p, cards.value]);
  const days = Math.max(0, Math.round((new Date(p.targetDate).getTime() - Date.now()) / DAY));
  const plan = planChallenge({
    goal: ch.goal,
    now: new Date(),
    targetDate: p.targetDate,
    dailyMinutes: p.dailyMinutes,
    studyDaysPerWeek: p.studyDaysPerWeek,
  });
  const kanji = learnedKanji(all, 'meaning');
  const words = learnedWords(all);
  return (
    <div class="stack">
      <BackToDojo />
      <div class="card stack">
        <div class="row">
          <span style={{ fontSize: '2.2rem' }} aria-hidden="true">
            {spec.emoji}
          </span>
          <div style={{ flex: 1 }}>
            <div class="small muted">{t('mode.challenge.title')}</div>
            <h1 style={{ margin: 0 }}>{goalName(ch.goal, ch.custom)}</h1>
          </div>
        </div>
        <div class="row" style={{ gap: 8 }}>
          <span class="pill">{t('mode.daysLeft', { n: days })}</span>
          <span class="pill">{t('challenge.daily', { n: p.dailyMinutes })}</span>
          <span class="pill">
            {spec.cefr} · ≈ {spec.jlpt}
          </span>
          {ahead !== undefined && (
            <span class={`pill ${ahead < -1 ? 'bad' : 'yolk'}`}>
              {ahead > 1
                ? t('today.pace.ahead', { n: ahead })
                : ahead < -1
                  ? t('today.pace.behind', { n: -ahead })
                  : t('today.pace.onTrack')}
            </span>
          )}
        </div>
        <Meter label={t('challenge.kanji')} value={kanji} target={p.targets.kanjiRead} />
        <Meter label={t('challenge.words')} value={words} target={p.targets.words} />
        <p class={`small verdict-line ${plan.verdict}`} style={{ margin: 0 }}>
          {t(`verdict.${plan.verdict}` as Key)} ·{' '}
          {t('challenge.hoursShort', { have: plan.hoursAvailable, lo: plan.hoursNeeded[0] })}
        </p>
        <button class="btn ghost small" onClick={onEdit}>
          {t('challenge.edit')}
        </button>
      </div>
      <h2 style={{ marginBottom: 0 }}>{t('challenge.route')}</h2>
      <p class="small muted" style={{ margin: 0 }}>
        {t('challenge.routeHelp')}
      </p>
      <ThemeRoute order={spec.themes} />
    </div>
  );
}

function Meter({ label, value, target }: { label: string; value: number; target: number }) {
  const v = Math.min(1, value / Math.max(1, target));
  return (
    <div>
      <div class="row" style={{ justifyContent: 'space-between' }}>
        <span class="small">{label}</span>
        <span class="small muted">
          {value} / {target}
        </span>
      </div>
      <div class="bar" role="progressbar" aria-valuemin={0} aria-valuemax={target} aria-valuenow={value}>
        <i style={{ width: `${v * 100}%` }} />
      </div>
    </div>
  );
}
