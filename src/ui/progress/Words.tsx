/** Vocabulario aprendido: por tema o por tipo de palabra; cada línea abre la ficha de diccionario. */
import { useEffect, useState } from 'preact/hooks';
import type { DictCard, ThemeIndexEntry, WordItem } from '../../core/content/schema.ts';
import { loadContentPool, loadDict, loadThemeIndex } from '../../app/data.ts';
import { cards } from '../../app/store.ts';
import { g, t, type Key } from '../../i18n/index.ts';
import { DictSheet } from '../shared/DictSheet.tsx';

/** Categoría gramatical del contenido → clave de i18n. */
const POS: Record<string, string> = {
  noun: 'noun',
  verb: 'verb',
  adj: 'adj',
  'adj-i': 'adj',
  'adj-na': 'adj',
  adv: 'adv',
  pron: 'pron',
  num: 'num',
  interj: 'interj',
  suffix: 'suffix',
  particle: 'particle',
  prt: 'particle',
  expr: 'expr',
};
const POS_ORDER = ['noun', 'verb', 'adj', 'adv', 'pron', 'num', 'particle', 'suffix', 'interj', 'expr', 'other'];
const posOf = (w: WordItem) => POS[w.pos] ?? 'other';

export function Words() {
  const [words, setWords] = useState<WordItem[]>([]);
  const [themes, setThemes] = useState<ThemeIndexEntry[]>([]);
  const [dict, setDict] = useState<Record<string, DictCard>>({});
  const [by, setBy] = useState<'theme' | 'pos'>('theme');
  const [open, setOpen] = useState<WordItem | undefined>();

  useEffect(() => {
    void loadContentPool().then((p) => setWords(p.words));
    void loadThemeIndex().then(setThemes);
    void loadDict()
      .then(setDict)
      .catch(() => {});
  }, []);

  const practiced = new Set([...cards.value.values()].filter((c) => c.fsrs.reps > 0).map((c) => c.itemId));
  const learned = words.filter((w) => practiced.has(w.id));
  const groups =
    by === 'theme'
      ? themes
          .map((th) => ({
            key: th.id,
            title: `${th.emoji} ${g(th.title)}`,
            list: learned.filter((w) => w.themes.includes(th.id)),
          }))
          .filter((x) => x.list.length)
      : POS_ORDER.map((p) => ({
          key: p,
          title: t(`pos.${p}` as Key),
          list: learned.filter((w) => posOf(w) === p),
        })).filter((x) => x.list.length);

  return (
    <div class="stack">
      <button class="btn ghost small" onClick={() => history.back()}>
        ← {t('progress.title')}
      </button>
      <h1>{t('words.title')}</h1>
      <div class="row">
        <div class="seg" role="group">
          <button aria-pressed={by === 'theme'} onClick={() => setBy('theme')}>
            {t('words.byTheme')}
          </button>
          <button aria-pressed={by === 'pos'} onClick={() => setBy('pos')}>
            {t('words.byPos')}
          </button>
        </div>
        <span class="spacer" />
        <span class="small muted">{t('words.count', { n: learned.length })}</span>
      </div>
      {!learned.length && <p class="muted">{t('words.empty')}</p>}
      {groups.map((gr) => (
        <div class="card" key={gr.key} style={{ padding: '8px 4px' }}>
          <h3 style={{ margin: '6px 12px' }}>{gr.title}</h3>
          {gr.list.map((w) => (
            <button class="wordrow" key={w.id} onClick={() => setOpen(w)}>
              <span class="w">
                {w.surface}
                {w.surface !== w.kana && <span class="small muted"> {w.kana}</span>}
              </span>
              <span class="r">{w.romaji ?? dict[w.id]?.r ?? ''}</span>
              <span class="g">{g(w.gloss)}</span>
            </button>
          ))}
        </div>
      ))}
      {open && dict[open.id] && (
        <DictSheet card={dict[open.id]!} gloss={g(open.gloss)} onClose={() => setOpen(undefined)} />
      )}
    </div>
  );
}
