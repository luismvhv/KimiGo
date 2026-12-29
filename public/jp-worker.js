/* KimiGo — analizador japonés en un Web Worker (motor de Kantoro: kuromoji + IPADIC).
 * Devuelve tokens; la pronunciación se calcula en src/engines/jp/pronounce.ts. */
'use strict';
self.window = self; // kuromoji.js espera `window`

/* kuromoji descarga el diccionario (*.dat.gz) con XHR y lo descomprime él mismo. Algunos servidores
 * (vite preview, ciertos CDN) lo sirven con Content-Encoding: gzip y el navegador ya lo entrega
 * descomprimido. Este XHR mínimo usa fetch y, si los bytes no son gzip, los vuelve a comprimir. */
class DictXHR {
  open(_m, url) { this.url = url; }
  send() {
    fetch(this.url)
      .then(async (r) => {
        this.status = r.status;
        this.statusText = r.statusText;
        let buf = await r.arrayBuffer();
        const b = new Uint8Array(buf, 0, 2);
        if (!(b[0] === 0x1f && b[1] === 0x8b)) buf = await new Response(new Blob([buf]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
        this.response = buf;
        if (this.onload) this.onload.call(this);
      })
      .catch((e) => {
        if (this.onerror) this.onerror(e);
      });
  }
}
self.XMLHttpRequest = DictXHR;
importScripts('vendor/kantoro-engine/lib/kuromoji.js', 'vendor/kantoro-engine/engine/romaji.js');

const url = (rel) => new URL(rel, self.location).href;
const t0 = performance.now();
const ready = new Promise((resolve, reject) =>
  kuromoji.builder({ dicPath: url('vendor/kantoro-engine/kuromoji-dict/') }).build((err, tk) => (err ? reject(err) : resolve(tk))),
);
ready.then(
  () => postMessage({ ev: 'ready', ms: Math.round(performance.now() - t0) }),
  (e) => postMessage({ ev: 'error', error: String((e && e.message) || e) }),
);

self.onmessage = async (ev) => {
  const m = ev.data;
  // kana → rōmaji con el conversor de Kantoro (no necesita el diccionario)
  if (m.op === 'romaji') {
    postMessage({ id: m.id, rom: m.kana.map((k) => self.RJRomaji.kanaToRomaji(String(k))) });
    return;
  }
  try {
    const tk = await ready;
    const toks = tk.tokenize(String(m.text).normalize('NFKC')).map((t) => ({
      surface_form: t.surface_form,
      pos: t.pos,
      pos_detail_1: t.pos_detail_1,
      basic_form: t.basic_form,
      reading: t.reading,
      pronunciation: t.pronunciation,
    }));
    postMessage({ id: m.id, toks });
  } catch (e) {
    postMessage({ id: m.id, err: String((e && e.message) || e) });
  }
};
