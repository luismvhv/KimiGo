/** Lectura de los SVG de KanjiVG sin DOM: trazos en orden y árbol de componentes. */
import { svgPathProperties } from 'svg-path-properties';

export interface KvgGroup {
  element?: string;
  phon?: string;
  radical?: string;
  position?: string;
  children: KvgGroup[];
  strokes: number[]; // índices de trazo contenidos directamente
}

export interface KvgChar {
  strokes: string[]; // d de cada trazo en orden
  root: KvgGroup;
}

const ATTR = /([\w:]+)="([^"]*)"/g;
function attrs(tag: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of tag.matchAll(ATTR)) out[m[1]!] = m[2]!;
  return out;
}

export function parseKanjiVG(svg: string): KvgChar {
  const start = svg.indexOf('<g id="kvg:StrokePaths');
  const end = svg.indexOf('<g id="kvg:StrokeNumbers');
  const body = svg.slice(start, end > 0 ? end : undefined);
  const root: KvgGroup = { children: [], strokes: [] };
  const stack: KvgGroup[] = [root];
  const strokes: string[] = [];
  const TAG = /<(\/?)(g|path)\b([^>]*?)(\/?)>/g;
  for (const m of body.matchAll(TAG)) {
    const [, close, name, rest, selfClose] = m;
    if (name === 'g') {
      if (close) stack.pop();
      else {
        const a = attrs(rest!);
        const g: KvgGroup = {
          element: a['kvg:element'],
          phon: a['kvg:phon'],
          radical: a['kvg:radical'],
          position: a['kvg:position'],
          children: [],
          strokes: [],
        };
        stack[stack.length - 1]!.children.push(g);
        if (!selfClose) stack.push(g);
      }
    } else if (name === 'path' && !close) {
      const a = attrs(rest!);
      if (a.d) {
        stack[stack.length - 1]!.strokes.push(strokes.length);
        strokes.push(a.d);
      }
    }
  }
  return { strokes, root };
}

/** Muestrea n puntos equidistantes de una trayectoria SVG. */
export function samplePath(d: string, n = 32): number[] {
  const p = new svgPathProperties(d);
  const len = p.getTotalLength();
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const pt = p.getPointAtLength((len * i) / (n - 1));
    out.push(Math.round(pt.x * 10) / 10, Math.round(pt.y * 10) / 10);
  }
  return out;
}

/** Componentes de primer nivel útiles (con kvg:element) bajo el grupo del carácter. */
export function topComponents(ch: KvgChar): KvgGroup[] {
  const charGroup = ch.root.children[0]?.children[0];
  if (!charGroup) return [];
  const out: KvgGroup[] = [];
  const walk = (g: KvgGroup, depth: number) => {
    for (const c of g.children) {
      if (c.element && depth === 0) out.push(c);
      else if (!c.element) walk(c, depth); // grupos sin elemento: atravesar
    }
  };
  walk(charGroup, 0);
  return out;
}

export function findPhon(ch: KvgChar): string | undefined {
  let found: string | undefined;
  const walk = (g: KvgGroup) => {
    if (found) return;
    if (g.phon) found = g.phon;
    g.children.forEach(walk);
  };
  walk(ch.root);
  return found;
}

/** Radical marcado en KanjiVG (kvg:radical="general" o "tradit"). */
export function findRadical(ch: KvgChar): string | undefined {
  let found: string | undefined;
  const walk = (g: KvgGroup, depth: number) => {
    if (found) return;
    if (depth > 0 && g.element && (g.radical === 'general' || g.radical === 'tradit')) found = g.element;
    g.children.forEach((c) => walk(c, depth + 1));
  };
  walk(ch.root, 0);
  return found;
}
