# KimiGo 君語

**Tu propia academia de japonés.** Kana y kanji grado a grado, como en la escuela japonesa, y japonés de viaje con speaking corregido. PWA local-first para hispanohablantes y angloparlantes.

- **Fude 筆** — escritura con trazado guiado: 運筆, hiragana y katakana por grupos (con su kanji de origen), kanji de 1º–3º de primaria en orden de componentes, etapas 書き順 → なぞり → うすい → 見て書く → 思い出して書く → 書き取り, y 空書き.
- **Dōjō 道場** — 18 temas de viaje como estaciones de una ruta por Japón. Lecciones con lectura, escritura, listening y speaking (Web Speech + el motor japonés de [Kantoro](https://github.com/luismvhv/Kantoro) para corregir por moras).
- **Repaso** — FSRS (ts-fsrs) por facetas con calificación implícita; furigana dinámica: cada kanji que aprendes en Fude pierde su furigana en Dōjō.
- **Hoy / Progreso** — plan del día, ritmo adaptativo, racha, semáforo semanal y sellos de estación.

El plan completo (pedagogía, currículo, arquitectura, fases y estado) está en [docs/PLAN.md](docs/PLAN.md). Identidad: [docs/branding.md](docs/branding.md). Decisiones y spikes: [docs/decisions.md](docs/decisions.md).

## Desarrollo

```bash
npm install
npm run dev            # http://localhost:5173
npm run test           # unidad (Vitest)
npm run test:e2e       # e2e en viewport de móvil (Playwright)
npm run validate:content
```

Regenerar datos (opcional: `public/data` ya está en el repo):

```bash
npm run data:fetch     # KanjiVG + KANJIDIC2 → data-src/
npm run data:build     # → public/data/
```

## Publicar
`deploy.yml` publica en GitHub Pages al hacer push a `main` (Settings → Pages → Source: GitHub Actions). El micrófono y la instalación como app requieren HTTPS, que Pages ya da.

## Licencias
Código: ver [LICENSE.md](LICENSE.md). Datos derivados de KanjiVG (CC BY-SA 3.0) y KANJIDIC2/JMdict (EDRDG, CC BY-SA 4.0) en `public/data/`: CC BY-SA. kuromoji.js (Apache 2.0) + IPADIC (NAIST) vía Kantoro. Créditos completos en la app (Ajustes → Créditos).
