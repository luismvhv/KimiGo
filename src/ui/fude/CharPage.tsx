/** Ficha de un kana o kanji + recorrido de etapas a–f (PLAN §4.3, §5.3). */
import { useEffect, useState } from 'preact/hooks';
import type { KanaItem, KanjiItem } from '../../core/content/schema.ts';
import { advance, afterWatch, initialStage, STAGES, type StageState } from '../../core/stroke/stages.ts';
import { charScore, writeGrade } from '../../core/stroke/index.ts';
import { loadAllKanji, loadFamilies, loadKana, type Family } from '../../app/data.ts';
import { db } from '../../db/index.ts';
import { graduateChar, logTime } from '../../app/learn.ts';
import { profile, refresh, writing } from '../../app/store.ts';
import { g, t, type Key } from '../../i18n/index.ts';
import { speak } from '../../engines/tts/index.ts';
import { StrokeAnimation, TracePad, type PadResult } from './TracePad.tsx';
import { Speaker } from '../shared/Speaker.tsx';
import { go } from '../shared/router.ts';
import { toast } from '../shared/Toast.tsx';
import { HIRAGANA, KATAKANA } from '../../core/kana/table.ts';
import { practiceSet } from './FudeSet.tsx';
import { DrawCheck } from './DrawCheck.tsx';
import { KunLabel, OnLabel } from '../shared/InfoTerm.tsx';

type Item = { kind: 'kana'; k: KanaItem } | { kind: 'kanji'; k: KanjiItem };

const kanaSay = (k: KanaItem) => (k.char === 'を' || k.char === 'ヲ' ? 'を' : k.char);

export function CharPage({ char, air = false }: { char: string; air?: boolean }) {
  const [item, setItem] = useState<Item | undefined>();
  const [families, setFamilies] = useState<Family[]>([]);
  const [allKanji, setAllKanji] = useState<KanjiItem[]>([]);
  const [st, setSt] = useState<StageState>(initialStage());
  const [note, setNote] = useState<string | undefined>();
  const [mine, setMine] = useState('');
  const [reveal, setReveal] = useState(false);
  const [t0] = useState(() => performance.now());

  useEffect(() => {
    (async () => {
      const kana = await loadKana();
      const k = kana.find((x) => x.char === char);
      if (k) setItem({ kind: 'kana', k });
      else {
        const all = await loadAllKanji();
        setAllKanji(all);
        const kj = all.find((x) => x.char === char);
        if (kj) setItem({ kind: 'kanji', k: kj });
        setFamilies(await loadFamilies());
      }
      const w = await db.writing.get(char);
      setSt(
        w && w.stage !== 'done' && w.stage !== 'a'
          ? { stage: w.stage, fails: 0, fast: false }
          : w?.stage === 'done'
            ? { stage: 'done', fails: 0, fast: false }
            : initialStage(),
      );
      const m = await db.mnemonics.get((k ? 'kana.' : 'kanji.') + char);
      setMine(typeof m?.text === 'string' ? m.text : '');
      setReveal(false);
      setNote(undefined);
    })();
    return () => void logTime(performance.now() - t0);
  }, [char]);

  if (!item) return <p class="muted">{t('common.loading')}</p>;
  const k = item.k;
  const id = item.kind === 'kana' ? `kana.${k.char}` : `kanji.${k.char}`;
  const deck = item.kind === 'kana' ? 'kana' : `kanji-g${(k as KanjiItem).grade}`;
  const wheels = profile.value?.romajiTrainingWheels ?? true;

  const saveStage = async (s: StageState) => {
    setSt(s);
    await db.writing.put({ char: k.char, stage: s.stage, fails: s.fails, updated: Date.now() });
    await refresh();
  };

  const onPad = async (r: PadResult) => {
    const next = advance(st, r);
    if (next.result === 'pass') setNote(t('stage.passed'));
    else if (next.result === 'back') setNote(t('stage.back'));
    else setNote(t('common.almost'));
    if (next.stage === 'done') {
      await graduateChar(id, deck, writeGrade(charScore(r.firstTryOk, r.total), r.hints));
      setNote(t('stage.done'));
    }
    await saveStage({ stage: next.stage, fails: next.fails, fast: next.fast });
  };

  const nextChar = (): string | undefined => {
    const set = practiceSet.value;
    if (set.includes(k.char)) return set.find((c) => c !== k.char && writing.value.get(c)?.stage !== 'done');
    if (item.kind === 'kana') {
      const order = [...HIRAGANA, ...KATAKANA].sort((a, b) => a.group - b.group);
      const i = order.findIndex((x) => x.char === k.char);
      return order.slice(i + 1).find((x) => writing.value.get(x.char)?.stage !== 'done')?.char;
    }
    const kj = k as KanjiItem;
    const same = allKanji.filter((x) => x.grade === kj.grade && !x.survival).sort((a, b) => a.order - b.order);
    const i = same.findIndex((x) => x.char === kj.char);
    return same.slice(i + 1).find((x) => writing.value.get(x.char)?.stage !== 'done')?.char;
  };

  if (air)
    return (
      <div class="air">
        <div class="topbar">
          <button class="btn ghost small" onClick={() => history.back()}>
            ← {t('common.back')}
          </button>
          <span class="spacer" />
          <b class="brush" style={{ fontSize: '1.6rem' }}>
            {k.char}
          </b>
        </div>
        <div style={{ flex: 1, display: 'grid', placeItems: 'center', padding: '0 16px' }}>
          <div style={{ width: '100%' }}>
            <p class="center">{t('group.freeAir')}</p>
            <DrawCheck strokes={k.strokes} big />
          </div>
        </div>
      </div>
    );

  const stageIdx = STAGES.indexOf(st.stage);
  const kj = item.kind === 'kanji' ? (k as KanjiItem) : undefined;
  const kn = item.kind === 'kana' ? (k as KanaItem) : undefined;
  const fam = kj?.phoneticFamily ? families.find((f) => f.id === kj.phoneticFamily) : undefined;
  const knownFamily = fam ? fam.members.filter((m) => m !== kj!.char && writing.value.get(m)?.stage === 'done') : [];
  const exampleWord = kj?.words[0];
  const blanked = exampleWord ? exampleWord[0].replace(kj!.char, '＿') : undefined;

  return (
    <div class="stack">
      <div class="row">
        <button
          class="btn ghost small"
          onClick={() =>
            practiceSet.value.includes(k.char)
              ? go(`/fude/set/${encodeURIComponent(practiceSet.value.join(''))}`)
              : go('/fude')
          }
        >
          ← {t('nav.fude')}
        </button>
        <span class="spacer" />
        <a class="btn ghost small" href={`#/fude/air/${encodeURIComponent(k.char)}`}>
          {t('fude.airWriting')}
        </a>
      </div>

      {/* Ficha */}
      <div class="card">
        <div class="row" style={{ alignItems: 'flex-start' }}>
          <div class="huge" style={{ fontSize: '4.5rem', margin: 0 }}>
            {k.char}
          </div>
          <div class="stack" style={{ flex: 1, minWidth: 0 }}>
            {kn && (
              <>
                <div class="row">
                  {wheels && <span class="pill yolk">{kn.romaji}</span>}
                  <Speaker text={kanaSay(kn)} slow={false} />
                </div>
                <div class="small">
                  <span class="muted">{t('fude.origin')}: </span>
                  <span class="brush" style={{ fontSize: '1.4rem' }}>
                    {kn.originKanji}
                  </span>
                  {kn.origin && <span class="muted"> ({kn.origin.reading})</span>} → {kn.char}
                </div>
              </>
            )}
            {kj && (
              <>
                <div style={{ fontSize: '1.15rem', fontWeight: 600 }}>{g(kj.keyword)}</div>
                <div class="row small">
                  <span class="pill">{t(`fude.type.${kj.type}` as Key)}</span>
                  <span class="pill">{t('fude.strokes', { n: kj.strokeCount })}</span>
                  <span class="pill">{t('fude.grade', { n: kj.grade })}</span>
                </div>
              </>
            )}
          </div>
        </div>
        {kj && kj.components.length > 0 && (
          <>
            <h3>{t('fude.components')}</h3>
            <div class="row">
              {kj.components.map((c) => (
                <span class="pill" key={c.char}>
                  <b class="brush" style={{ fontSize: '1.2rem' }}>
                    {c.char}
                  </b>{' '}
                  {g(c.name)} {c.role === 'phonetic' && '· 音'}
                  {c.char === kj.radical && <small> · {t('group.radical')}</small>}
                </span>
              ))}
            </div>
          </>
        )}
        {fam && (
          <>
            <h3>{t('fude.family')}</h3>
            {knownFamily.length > 0 && !reveal ? (
              <div class="feedback mid">
                <p style={{ margin: 0 }}>{t('fude.familyPredict', { p: fam.phonetic, r: fam.reading })}</p>
                <button class="btn small ghost" style={{ marginTop: 8 }} onClick={() => setReveal(true)}>
                  {t('common.answer')}
                </button>
              </div>
            ) : (
              <div class="row ja">
                {fam.members.map((m) => (
                  <span
                    key={m}
                    class="pill"
                    style={{
                      fontSize: '1.1rem',
                      opacity: m === kj!.char || writing.value.get(m)?.stage === 'done' ? 1 : 0.45,
                    }}
                  >
                    {m}
                  </span>
                ))}
                <span class="muted small">{fam.reading}</span>
              </div>
            )}
          </>
        )}
        {kj && (
          <>
            <h3>{t('fude.readings')}</h3>
            <div class="ja small">
              {kj.on.length > 0 && (
                <div>
                  <OnLabel /> {kj.on.join('・')}
                </div>
              )}
              {kj.kun.length > 0 && (
                <div>
                  <KunLabel /> {kj.kun.join('・')}
                </div>
              )}
            </div>
            {kj.words.length > 0 && (
              <>
                <h3>{t('fude.words')}</h3>
                <div class="list">
                  {kj.words.map(([s, r, gl]) => (
                    <div class="row" key={s}>
                      <ruby class="ja" style={{ fontSize: '1.3rem' }}>
                        {s}
                        <rt>{r}</rt>
                      </ruby>
                      <span class="muted small">{gl}</span>
                      <span class="spacer" />
                      <button class="icon-btn" onClick={() => speak(r)} aria-label={t('common.listen')}>
                        🔊
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}
        <h3>{t('fude.mnemonic')}</h3>
        {kn && <p style={{ margin: 0 }}>{g(kn.mnemonic)}</p>}
        {kj?.mnemonic && <p style={{ margin: 0 }}>{g(kj.mnemonic)}</p>}
        <label class="field">
          <span>{t('fude.myMnemonic')}</span>
          <input
            class="input"
            style={{ fontSize: '1rem', fontFamily: 'var(--font-ui)' }}
            value={mine}
            onChange={async (e) => {
              const v = (e.target as HTMLInputElement).value;
              setMine(v);
              await db.mnemonics.put({ itemId: id, text: v });
            }}
          />
        </label>
      </div>

      {/* Etapas */}
      <div class="card">
        <div class="stage-dots" aria-hidden="true">
          {STAGES.map((s, i) => (
            <i key={s} class={st.stage === 'done' || i < stageIdx ? 'on' : i === stageIdx ? 'cur' : ''} />
          ))}
        </div>
        {st.stage !== 'done' && <h3 class="center">{t(`stage.${st.stage}` as Key)}</h3>}
        {note && (
          <p class="center small" role="status">
            {note}
          </p>
        )}

        {st.stage === 'a' && (
          <>
            <StrokeAnimation strokes={k.strokes} />
            <div class="footer-actions">
              <button class="btn ghost" onClick={() => saveStage(afterWatch(false))}>
                {t('stage.trace')}
              </button>
              <button class="btn" onClick={() => saveStage(afterWatch(true))}>
                {t('stage.tryMemory')}
              </button>
            </div>
          </>
        )}
        {st.stage === 'b' && (
          <TracePad key={`b${st.fails}`} strokes={k.strokes} guide="solid" mode="trace" onDone={onPad} />
        )}
        {st.stage === 'c' && (
          <TracePad key={`c${st.fails}`} strokes={k.strokes} guide="faint" mode="free" onDone={onPad} />
        )}
        {st.stage === 'd' && (
          <>
            <div class="row" style={{ justifyContent: 'center' }}>
              <span class="brush" style={{ fontSize: '3.5rem', lineHeight: 1 }}>
                {k.char}
              </span>
            </div>
            <TracePad key={`d${st.fails}`} strokes={k.strokes} guide="none" mode="free" onDone={onPad} />
          </>
        )}
        {st.stage === 'e' && (
          <>
            <div class="row" style={{ justifyContent: 'center' }}>
              {kn && (
                <>
                  {wheels && (
                    <span class="pill yolk" style={{ fontSize: '1.2rem' }}>
                      {kn.romaji}
                    </span>
                  )}
                  <Speaker text={kanaSay(kn)} slow={false} auto />
                </>
              )}
              {kj && (
                <span>
                  <b>{g(kj.keyword)}</b>
                  {exampleWord && <span class="muted"> · {exampleWord[1]}</span>}
                </span>
              )}
            </div>
            <TracePad
              key={`e${st.fails}${st.fast}`}
              strokes={k.strokes}
              guide="none"
              mode="free"
              onDone={onPad}
              hintsAllowed={!st.fast}
            />
          </>
        )}
        {st.stage === 'f' && (
          <>
            <div class="row" style={{ justifyContent: 'center' }}>
              {kn && (
                <>
                  <span class="small muted">{t('stage.f.kana')}</span>
                  <Speaker text={kanaSay(kn)} slow={false} auto />
                </>
              )}
              {kj && exampleWord && (
                <span class="ja" style={{ fontSize: '1.4rem' }}>
                  {blanked}（{exampleWord[1]}）<span class="muted small"> {exampleWord[2]}</span>
                </span>
              )}
              {kj && !exampleWord && <b>{g(kj.keyword)}</b>}
            </div>
            <TracePad
              key={`f${st.fails}`}
              strokes={k.strokes}
              guide="none"
              mode="free"
              onDone={onPad}
              hintsAllowed={false}
            />
          </>
        )}
        {st.stage === 'done' && (
          <div class="center stack">
            <p>{t('stage.done')}</p>
            <div class="row" style={{ justifyContent: 'center' }}>
              <button class="btn ghost" onClick={() => saveStage(initialStage())}>
                {t('stage.replay')}
              </button>
              {nextChar() && (
                <button
                  class="btn yolk"
                  onClick={() => {
                    const n = nextChar();
                    if (n) go(`/fude/c/${encodeURIComponent(n)}`);
                    else toast(t('common.done'));
                  }}
                >
                  {t('common.next')} →
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
