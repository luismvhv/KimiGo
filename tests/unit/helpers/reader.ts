/** Lector para tests: kuromoji (IPADIC) en Node → pronunciación en kana, con números leídos. */
import kuromoji from 'kuromoji';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pronounce } from '../../../src/engines/jp/pronounce.ts';

export async function makeNodeReader(): Promise<(s: string) => Promise<string>> {
  const require = createRequire(import.meta.url);
  const dicPath = path.join(path.dirname(require.resolve('kuromoji/package.json')), 'dict');
  const tk = await new Promise<kuromoji.Tokenizer<kuromoji.IpadicFeatures>>((res, rej) =>
    kuromoji.builder({ dicPath }).build((e, t) => (e ? rej(e) : res(t))),
  );
  return async (s: string) => pronounce(tk.tokenize(s.normalize('NFKC')));
}
