# KimiGo — instrucciones para Claude Code

Lee docs/PLAN.md antes de cualquier tarea. Trabaja solo en la fase indicada (§11) y no avances sin que se cumplan sus criterios de aceptación. El estado de cada fase está en §11.0; actualízalo al terminar.

## Comandos
- npm run dev | build | typecheck | lint | test | test:cov | test:e2e
- npm run validate:content   (obligatorio tras tocar content/ o scripts/)
- npm run data:fetch         (descarga KanjiVG y KANJIDIC2 a data-src/, en .gitignore)
- npm run data:build         (regenera public/data desde data-src y content)
- npm run engine:sync        (copia el motor de Kantoro a public/vendor/kantoro-engine; KANTORO_DIR=../Kantoro)
- npm run simulate           (simulate-learner: ritmo y carga de repasos a 180 días)
- npm run icons              (PNG del icono desde public/icons/icon.svg)
- npm run audio:gen          (pendiente del spike de TTS)

## Reglas
- TypeScript estricto: sin `any` ni `@ts-ignore` salvo justificación en un comentario.
- La lógica de aprendizaje (srs, pace, placement, exams, planner, stroke, speech-eval, exercises) vive en src/core como funciones puras con tests. La UI no contiene lógica de evaluación.
- No escribas texto japonés ni de interfaz en los componentes: el japonés va en content/ y la interfaz en src/i18n/{es,en}.json.
- No edites public/vendor/kantoro-engine; los cambios del motor se hacen en Kantoro y se sincronizan.
- Contenido japonés: natural, cortés con el personal y llano solo en escenas con amigos (★3+). Cada frase lleva kana, glosa ES y EN, y variantes aceptadas. Marca review: pending. Kanji marcados como {base|lectura} (docs/content-guide.md).
- Los ítems nuevos no pueden usar kanji por encima de su nivel sin furigana (lo comprueba el validador).
- Tests de speaking: con transcripciones grabadas, nunca con ASR en vivo.
- Las decisiones técnicas y los resultados de spikes van a docs/decisions.md.
- Identidad visual: docs/branding.md (washi, sumi, madera, yema #E8A838). Colores solo como tokens de src/ui/styles.css.
- Commits en español, pequeños y descriptivos. Sube `version` en package.json al publicar (el service worker se regenera en cada build).
- Ante una duda de producto o pedagogía que el plan no resuelva: propón 2 opciones con pros y contras y pregunta antes de construir.
