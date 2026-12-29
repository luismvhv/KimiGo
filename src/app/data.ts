/** Carga perezosa de public/data con caché en memoria. */
import type {
  DictCard,
  FudeGroup,
  KanaWord,
  Particle,
  KanaItem,
  KanjiItem,
  Theme,
  ThemeIndexEntry,
  SurvivalWord,
  WordItem,
  PhraseItem,
  MinimalPair,
  JlptPack,
} from '../core/content/schema.ts';

export interface Family {
  id: string;
  phonetic: string;
  reading: string;
  members: string[];
}

const cache = new Map<string, Promise<unknown>>();
function load<T>(rel: string): Promise<T> {
  let p = cache.get(rel);
  if (!p) {
    p = fetch(`${import.meta.env.BASE_URL}data/${rel}`).then((r) => {
      if (!r.ok) throw new Error(`${rel}: HTTP ${r.status}`);
      return r.json();
    });
    p.catch(() => cache.delete(rel));
    cache.set(rel, p);
  }
  return p as Promise<T>;
}

export const loadKana = () => load<KanaItem[]>('kana.json');
/** Ruta, simulacro y prueba de nivel del JLPT N5 (KG-09) */
export const loadJlptN5 = () => load<JlptPack>('jlpt-n5.json');
export const loadKanjiGrade = (g: 1 | 2 | 3) => load<KanjiItem[]>(`kanji/grade-${g}.json`);
export const loadSurvivalKanji = () => load<KanjiItem[]>('kanji/survival.json');
export const loadThemeIndex = () => load<ThemeIndexEntry[]>('themes/index.json');
export const loadTheme = (id: string) => load<Theme>(`themes/${id}.json`);
export const loadSurvival = () => load<SurvivalWord[]>('survival.json');
export const loadFamilies = () => load<Family[]>('families.json');

export async function loadAllKanji(): Promise<KanjiItem[]> {
  const gs = await Promise.all([loadKanjiGrade(1), loadKanjiGrade(2), loadKanjiGrade(3), loadSurvivalKanji()]);
  return gs.flat();
}

export interface ContentPool {
  words: WordItem[];
  phrases: PhraseItem[];
  pairs: MinimalPair[];
}

/** Todo el contenido de temas disponible (para repasos e intercalado). */
export async function loadContentPool(): Promise<ContentPool> {
  const idx = await loadThemeIndex();
  const themes = await Promise.all(idx.filter((t) => t.starsAvailable.length).map((t) => loadTheme(t.id)));
  const stars = themes.flatMap((t) => t.stars);
  return {
    words: stars.flatMap((s) => s.words),
    phrases: stars.flatMap((s) => s.phrases),
    pairs: stars.flatMap((s) => s.pairs),
  };
}

export const loadParticles = () => load<Particle[]>('particles.json');
export const loadDict = () => load<Record<string, DictCard>>('dict.json');

export const loadGroups = () => load<FudeGroup[]>('groups.json');
export const loadKanaWords = () => load<KanaWord[]>('kana-words.json');
