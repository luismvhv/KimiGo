import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const DATA_SRC = path.join(ROOT, 'data-src');
export const CONTENT = path.join(ROOT, 'content');
export const OUT = path.join(ROOT, 'public/data');
export const KANTORO_DIR = process.env.KANTORO_DIR ?? path.resolve(ROOT, '../Kantoro');
