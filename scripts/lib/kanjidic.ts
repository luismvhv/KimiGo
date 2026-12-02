import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { DATA_SRC } from './paths.ts';

export interface KdEntry {
  s: number;
  g: number | null;
  j: number | null;
  f: number | null;
  on: string[];
  kun: string[];
  en: string[];
  es: string[];
  w: [string, string, string][];
}

export function loadKanjidic(): Record<string, KdEntry> {
  const buf = fs.readFileSync(path.join(DATA_SRC, 'kanjidic.json.gz'));
  return JSON.parse(zlib.gunzipSync(buf).toString('utf8')) as Record<string, KdEntry>;
}

export const hex = (ch: string) => ch.codePointAt(0)!.toString(16).padStart(5, '0');
