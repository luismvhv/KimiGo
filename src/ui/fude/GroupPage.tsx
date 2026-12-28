/**
 * Un grupo de Fude (una fila del 五十音 o un grupo de kanji): Conoce → Traza para cada grafo,
 * y al final Practica con palabras. El progreso se guarda por grupo.
 */
import { useEffect, useMemo, useState } from 'preact/hooks';
import * as wanakana from 'wanakana';
import type { FudeGroup, KanaItem, KanaWord, KanjiItem, Stroke } from '../../core/content/schema.ts';
import {
  byReadability,
  groupPassed,
  groupPractice,
  groupSteps,
  wordsFor,
  type Graph,
  type GroupEx,
  type GWord,
} from '../../core/groups/index.ts';
import { loadAllKanji, loadGroups, loadKana, loadKanaWords } from '../../app/data.ts';
import { recordOutcome } from '../../app/learn.ts';
import { db } from '../../db/index.ts';
import { groupProgress, refresh, writing } from '../../app/store.ts';
import { asr } from '../../engines/asr/index.ts';
import { g, t } from '../../i18n/index.ts';
import { go } from '../shared/router.ts';
import { Yolk } from '../shared/Yolk.tsx';
import { GraphExplain } from './GraphExplain.tsx';
import { GraphTrace } from './GraphTrace.tsx';
import { GroupPractice, type GxResult } from './GroupPractice.tsx';

interface Data {
  group: FudeGroup;
  next?: FudeGroup;
  graphs: Map<string, Graph>;
  words: Map<string, GWord[]>;
}

export function GroupPage({ id }: { id: string }) {
  const [data, setData] = useState<Data | undefined>();
  const [step, setStep] = useState(0);
  const [practice, setPractice] = useState<{ ex: GroupEx[]; ok: number; total: number; end?: boolean } | undefined>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    (async () => {
      const [groups, kana, kanji, kw] = await Promise.all([loadGroups(), loadKana(), loadAllKanji(), loadKanaWords()]);
      const i = groups.findIndex((x) => x.id === id);
      const group = groups[i];
      if (!group) return;
      const kanaBy = new Map(kana.map((k) => [k.char, k]));
      const kanjiBy = new Map(kanji.map((k) => [k.char, k]));
      const graphs = new Map<string, Graph>();
      for (const c of group.chars) {
        const k = kanaBy.get(c);
        if (k) graphs.set(c, { kind: 'kana', item: k as KanaItem });
        else if (kanjiBy.get(c)) graphs.set(c, { kind: 'kanji', item: kanjiBy.get(c) as KanjiItem });
      }
      // grafos ya vistos en la ruta (este grupo y los anteriores): sus palabras van primero
      const known = new Set(groups.slice(0, i + 1).flatMap((x) => x.chars));
      if (group.script !== 'hira')
        groups
          .filter((x) => (group.script === 'kata' ? x.script === 'hira' : x.script !== 'kanji'))
          .forEach((x) => x.chars.forEach((c) => known.add(c)));
      const words = new Map(
        [...graphs].map(([c, gr]) => [
          c,
          byReadability(
            wordsFor(gr, kw as KanaWord[], (k) => wanakana.toRomaji(k)),
            known,
          ),
        ]),
      );
      setData({ group, next: groups[i + 1], graphs, words });
      const saved = (await db.groups.get(id))?.step ?? 0;
      setStep(saved);
      setPractice(undefined);
    })();
  }, [id]);

  const steps = useMemo(() => (data ? groupSteps(data.group) : []), [data]);
  if (!data) return <p class="muted">{t('common.loading')}</p>;
  const { group } = data;
  const cur = steps[Math.min(step, steps.length - 1)]!;
  const done = groupProgress.value.get(id)?.done;

  const save = async (s: number, extra: { done?: boolean; best?: number } = {}) => {
    const prev = await db.groups.get(id);
    await db.groups.put({
      id,
      step: s,
      done: extra.done ?? prev?.done ?? false,
      best: Math.max(prev?.best ?? 0, extra.best ?? 0),
      updated: Date.now(),
    });
    await refresh();
  };
  const goStep = async (s: number) => {
    setStep(s);
    await save(s);
    scrollTo(0, 0);
  };
  const itemId = (c: string) => (data.graphs.get(c)?.kind === 'kana' ? `kana.${c}` : `kanji.${c}`);
  const strokesOf = (c: string): Stroke[] => data.graphs.get(c)?.item.strokes ?? [];
  const deck = group.script === 'kanji' ? `kanji-g${group.grade ?? 1}` : 'kana';

  const startPractice = () => {
    const ex = groupPractice(group, data.words, {
      seed: Date.now() % 100000,
      speaking: asr().available(),
      isKanji: group.script === 'kanji',
    });
    setPractice({ ex, ok: 0, total: 0 });
    setAttempt((a) => a + 1);
  };

  // ── Práctica ──
  if (cur.kind === 'practice' && practice && !practice.end)
    return (
      <GroupPractice
        key={attempt}
        exercises={practice.ex}
        strokesOf={strokesOf}
        onExit={() => setPractice(undefined)}
        onResult={async (ex, r: GxResult) => {
          setPractice((p) => p && { ...p, ok: p.ok + (r.correct ? 1 : 0), total: p.total + 1 });
          const kanji = data.graphs.get(ex.char)?.kind === 'kanji';
          await recordOutcome({
            itemId: itemId(ex.char),
            facet: ex.type === 'G_WRITE' ? 'write' : kanji ? 'meaning' : 'read',
            exerciseType: ex.type,
            skill:
              ex.type === 'G_WRITE'
                ? 'writing'
                : ex.type === 'G_SPEAK'
                  ? 'speaking'
                  : ex.type === 'G_LISTEN' || ex.type === 'G_MISSING'
                    ? 'listening'
                    : 'reading',
            deck,
            outcome: r,
          });
        }}
        onEnd={() =>
          setPractice((p) => {
            if (!p) return p;
            if (groupPassed(p.total - p.ok, p.total)) void save(step, { done: true, best: p.ok });
            return { ...p, end: true };
          })
        }
      />
    );

  if (cur.kind === 'practice' && practice?.end) {
    const passed = groupPassed(practice.total - practice.ok, practice.total);
    return (
      <div class="center stack" style={{ paddingTop: 30 }}>
        <Yolk value={practice.total ? practice.ok / practice.total : 1} size={120} />
        <h1>{passed ? t('group.done') : t('common.almost')}</h1>
        <p class="muted">{g(group.title)}</p>
        <p style={{ fontSize: '1.3rem' }}>
          {practice.ok} / {practice.total}
        </p>
        {!passed && <p class="feedback mid">{t('group.failed', { n: practice.total - practice.ok })}</p>}
        <div class="row" style={{ justifyContent: 'center' }}>
          <button class="btn ghost" onClick={() => go('/fude')}>
            {t('nav.fude')}
          </button>
          {passed && data.next ? (
            <a class="btn yolk" href={`#/fude/g/${encodeURIComponent(data.next.id)}`}>
              {t('group.nextGroup')} →
            </a>
          ) : (
            !passed && (
              <button class="btn yolk" onClick={startPractice}>
                {t('group.retry')}
              </button>
            )
          )}
        </div>
      </div>
    );
  }

  // ── Conoce / Traza ──
  const charIdx = cur.kind === 'practice' ? group.chars.length : group.chars.indexOf(cur.char);
  return (
    <div class="stack">
      <div class="row">
        <button class="btn ghost small" onClick={() => go('/fude')}>
          ← {t('nav.fude')}
        </button>
        <span class="spacer" />
        <span class="small muted">{g(group.title)}</span>
      </div>
      {/* ruta del grupo: un punto por grafo y uno para la práctica */}
      <div
        class="row"
        style={{ justifyContent: 'center', gap: 8 }}
        aria-label={t('group.progress', { n: charIdx, total: group.chars.length })}
      >
        {group.chars.map((c, i) => {
          const learned = writing.value.get(c)?.stage === 'done';
          const here = i === charIdx;
          return (
            <button
              key={c}
              class="kchar"
              style={{ width: 44, height: 44, fontSize: '1.2rem', outline: here ? '2px solid var(--yolk)' : undefined }}
              data-s={learned ? 'ok' : 'todo'}
              onClick={() => goStep(i * 2)}
              aria-current={here ? 'step' : undefined}
            >
              {c}
            </button>
          );
        })}
        <button
          class="kchar"
          style={{
            width: 44,
            height: 44,
            fontSize: '1rem',
            outline: cur.kind === 'practice' ? '2px solid var(--yolk)' : undefined,
          }}
          data-s={done ? 'ok' : 'todo'}
          onClick={() => goStep(steps.length - 1)}
        >
          練
        </button>
      </div>
      <div
        class="seg"
        aria-hidden="true"
        style={{ alignSelf: 'center', margin: '0 auto', display: 'flex', width: 'fit-content' }}
      >
        {(['explain', 'trace', 'practice'] as const).map((k) => (
          <button key={k} type="button" aria-pressed={cur.kind === k} tabIndex={-1}>
            {t(`group.step.${k}`)}
          </button>
        ))}
      </div>

      {cur.kind === 'explain' && (
        <>
          <GraphExplain key={cur.char} graph={data.graphs.get(cur.char)!} words={data.words.get(cur.char) ?? []} />
          <button class="btn yolk block" onClick={() => goStep(step + 1)}>
            {t('group.next.trace')} →
          </button>
        </>
      )}
      {cur.kind === 'trace' && (
        <div class="card">
          <div class="center hand" style={{ fontSize: '2.4rem' }}>
            {cur.char}
          </div>
          {(() => {
            const gr = data.graphs.get(cur.char);
            return gr?.kind === 'kana' && gr.item.printNote ? (
              <p class="print-hint">
                {t('print.traceHint')}
                <span class="ja">{cur.char}</span>
              </p>
            ) : null;
          })()}
          <GraphTrace
            key={cur.char}
            char={cur.char}
            itemId={itemId(cur.char)}
            deck={deck}
            strokes={strokesOf(cur.char)}
            onDone={() => goStep(step + 1)}
          />
        </div>
      )}
      {cur.kind === 'practice' && (
        <div class="card center stack">
          <p>{t('group.toPractice')}</p>
          <div class="row hand" style={{ justifyContent: 'center', fontSize: '2rem', gap: 14 }}>
            {group.chars.map((c) => (
              <span key={c}>{c}</span>
            ))}
          </div>
          <button class="btn yolk block" onClick={startPractice}>
            {t('common.start')}
          </button>
        </div>
      )}
    </div>
  );
}
