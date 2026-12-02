import { signal } from '@preact/signals';
import es from './es.json';
import en from './en.json';
import type { Gloss, Lang } from '../core/content/schema.ts';

const DICTS: Record<Lang, Record<string, string>> = { es, en };
export const lang = signal<Lang>('es');

export type Key = keyof typeof es;

export function t(key: Key, vars: Record<string, string | number> = {}): string {
  const s = DICTS[lang.value][key] ?? DICTS.es[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}

/** Glosa en el idioma de la interfaz. */
export const g = (x: Gloss | undefined): string => (x ? x[lang.value] : '');
