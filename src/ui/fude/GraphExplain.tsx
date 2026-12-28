/** Pestaña «Conoce»: el grafo, de dónde viene, qué significa o cómo suena y en qué palabras se usa. */
import * as wanakana from 'wanakana';
import { explainGraph, type Graph, type GWord } from '../../core/groups/index.ts';
import type { Gloss, KanjiItem } from '../../core/content/schema.ts';
import { KunLabel, OnLabel } from '../shared/InfoTerm.tsx';
import { profile } from '../../app/store.ts';
import { speak } from '../../engines/tts/index.ts';
import { g, t, type Key } from '../../i18n/index.ts';
import { Speaker } from '../shared/Speaker.tsx';

const fmt = (v: string | Gloss) => (typeof v === 'string' ? v : g(v));
export const sayChar = (c: string) => (c === 'を' || c === 'ヲ' ? 'を' : c === 'ー' ? 'コーヒー' : c);

export function GraphExplain({ graph, words }: { graph: Graph; words: GWord[] }) {
  const wheels = profile.value?.romajiTrainingWheels ?? true;
  const lines = explainGraph(graph);
  const it = graph.item;
  return (
    <div class="stack">
      <div class="row" style={{ alignItems: 'center', gap: 18 }}>
        <div class="huge" style={{ margin: 0, fontSize: '6rem' }}>
          {it.char}
        </div>
        <div class="stack" style={{ flex: 1 }}>
          {graph.kind === 'kana' ? (
            <div class="row">
              {(wheels || graph.item.kind !== 'basic') && (
                <span class="pill yolk" style={{ fontSize: '1.2rem' }}>
                  {graph.item.romaji}
                </span>
              )}
              <Speaker text={sayChar(it.char)} slow={false} auto />
            </div>
          ) : (
            <>
              <div style={{ fontSize: '1.3rem', fontWeight: 600 }}>{g(graph.item.keyword)}</div>
              <div class="small muted">{t('fude.strokes', { n: graph.item.strokeCount })}</div>
            </>
          )}
        </div>
      </div>

      {graph.kind === 'kana' && graph.item.kind === 'basic' && (
        <div class="card flat origin-pair">
          <figure>
            <span class="hand" style={{ fontSize: '3rem' }}>
              {graph.item.originKanji}
            </span>
            {graph.item.origin && <figcaption title={t('group.readingKanji')}>{graph.item.origin.reading}</figcaption>}
          </figure>
          <span class="muted" aria-hidden="true">
            →
          </span>
          <figure>
            <span class="hand" style={{ fontSize: '3rem' }}>
              {it.char}
            </span>
            <figcaption>{graph.item.romaji}</figcaption>
          </figure>
        </div>
      )}

      <div class="card flat">
        <h3 style={{ marginTop: 0 }}>{t('group.origin')}</h3>
        {lines.map((l, i) => (
          <p key={i} style={{ margin: '0 0 8px' }}>
            {t(l.key as Key, Object.fromEntries(Object.entries(l.vars ?? {}).map(([k, v]) => [k, fmt(v)])))}
          </p>
        ))}
        {graph.kind === 'kanji' && graph.item.components.length > 0 && (
          <>
            <h3>{t('group.components')}</h3>
            <p class="small muted" style={{ margin: '0 0 8px' }}>
              {t('group.componentsHelp')}
            </p>
            <div class="row">
              {graph.item.components.map((c) => (
                <span class="pill comp-chip" key={c.char}>
                  <b class="hand" style={{ fontSize: '1.2rem' }}>
                    {c.char}
                  </b>{' '}
                  {g(c.name)}
                  {c.role === 'phonetic' && ' · 音'}
                  {c.char === (graph.item as KanjiItem).radical && <small>{t('group.radical')}</small>}
                </span>
              ))}
            </div>
          </>
        )}
        {graph.kind === 'kana' && (
          <>
            <h3>{t('group.mnemonic')}</h3>
            <p style={{ margin: 0 }}>{g(graph.item.mnemonic)}</p>
          </>
        )}
      </div>

      {graph.kind === 'kana' && graph.item.printNote && (
        <div class="card flat">
          <h3 style={{ marginTop: 0 }}>{t('print.title')}</h3>
          <div class="print-pair">
            <figure>
              <span class="hand">{it.char}</span>
              <figcaption>{t('print.hand')}</figcaption>
            </figure>
            <figure>
              <span class="ja">{it.char}</span>
              <figcaption>{t('print.print')}</figcaption>
            </figure>
          </div>
          <p style={{ margin: '8px 0 0' }}>{g(graph.item.printNote)}</p>
        </div>
      )}

      {graph.kind === 'kanji' && (
        <div class="card flat">
          <h3 style={{ marginTop: 0 }}>{t('group.readings')}</h3>
          <div class="ja">
            {graph.item.on.length > 0 && (
              <div>
                <OnLabel /> {graph.item.on.map((x) => `${x} (${wanakana.toRomaji(x).toUpperCase()})`).join('・')}
              </div>
            )}
            {graph.item.kun.length > 0 && (
              <div>
                <KunLabel />{' '}
                {graph.item.kun.map((x) => `${x} (${wanakana.toRomaji(x.replace(/[.-]/g, ''))})`).join('・')}
              </div>
            )}
          </div>
        </div>
      )}

      {words.length > 0 && (
        <div class="card flat">
          <h3 style={{ marginTop: 0 }}>{t('group.words')}</h3>
          <div class="list">
            {words.slice(0, 4).map((w) => (
              <div class="row" key={w.w}>
                {graph.kind === 'kanji' ? (
                  <ruby class="hand" style={{ fontSize: '1.35rem' }}>
                    {w.w}
                    <rt>{w.kana}</rt>
                  </ruby>
                ) : (
                  <span class="hand" style={{ fontSize: '1.35rem' }}>
                    {[...w.w].map((c, i) => (
                      <span key={i} style={c === it.char ? { color: 'var(--yolk-ink)', fontWeight: 700 } : undefined}>
                        {c}
                      </span>
                    ))}
                  </span>
                )}
                <span class="small muted">{w.romaji}</span>
                <span class="small">{g(w.gloss)}</span>
                <span class="spacer" />
                <button class="icon-btn" onClick={() => speak(w.kana)} aria-label={t('common.listen')}>
                  🔊
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
