# Registro de decisiones y resultados de spikes

> Cada decisión técnica o desviación del plan se anota aquí (y, si cambia el plan, también en `PLAN.md` §17).

## Spikes de F0

| # | Spike | Estado | Resultado |
|---|---|---|---|
| 1 | KanjiVG: parseo, cobertura de kana, `kvg:phon` | ✅ | KanjiVG **sí** cubre hiragana y katakana (`03042.svg` = あ, 3 trazos). Se parsea sin DOM (`scripts/lib/svg.ts`) y se muestrea con `svg-path-properties` a 32 puntos. `kvg:phon` da 68 familias fonéticas dentro de 1º–3º; algunas son ruido (田→細, 東→練) y se corregirán con `content/phonetic-families.yaml` cuando exista. No hace falta AnimCJK. |
| 2 | Motor de Kantoro en un worker dentro del build | ✅ parcial | Se usa solo kuromoji + IPADIC (sin JMdict) en `public/jp-worker.js`. Arranca en **3,3 s** en Chromium de escritorio (headless). Hallazgo: si el servidor manda los `*.dat.gz` con `Content-Encoding: gzip` (vite preview, algunos CDN), kuromoji falla con «invalid file signature»; el worker trae un XHR mínimo que vuelve a comprimir si hace falta. **Pendiente:** medir memoria y tiempo en un Android de gama media. |
| 3 | Web Speech: `maxAlternatives` y modo de una frase en Chrome Android | ⬜ | Requiere un móvil real. La app ya usa `continuous = false` y `maxAlternatives = 5`. |
| 4 | Vosk con gramática cerrada y small-ja | ⬜ | Requiere probar vosk-browser en el móvil. Interfaz `AsrEngine` preparada. |
| 5 | TTS: Google Cloud TTS frente a VOICEVOX | ⬜ | Sin claves en este entorno. v1 usa `speechSynthesis` ja-JP (calidad según el dispositivo). |
| 6 | IndexedDB compartida con Kantoro | ✅ (condicionado) | IndexedDB es por **origen**, no por ruta: `luismvhv.github.io/Kantoro` y `luismvhv.github.io/KimiGo` comparten origen y pueden leerse mutuamente. Deja de valer si alguna de las dos pasa a un dominio propio (Kantoro tuvo un `CNAME` que luego se borró). Alternativa siempre válida: importar el JSON exportado. |

## Decisiones

### 2026-12-02 · Nombre e identidad
La app se llama **KimiGo** (君語: «tú» + «idioma»). Paleta Japandi (washi `#F7F5F0`, sumi `#1E1E1E`, madera `#C8B6A6`) con acento yema `#E8A838`. La yema sustituye al sello 読 de Kantoro en logotipo, progreso, racha y sellos de estación. Ver `docs/branding.md`.

### 2026-12-02 · Repositorio y despliegue
Repo `luismvhv/KimiGo`. GitHub Pages con `BASE_PATH=/<repo>/` (workflow `deploy.yml`, rama `main`). En el plan gratuito, Pages exige repositorio público.

### 2026-12-02 · Versiones del stack
Vite 8, TypeScript 6, Preact 11, Vitest 5, Playwright 1.63, Dexie 4, ts-fsrs 5, Zod 4 (las vigentes a diciembre de 2026).

### 2026-12-02 · Motor de Kantoro en `public/vendor/`
El plan lo ponía en `vendor/`. Como el worker lo carga en tiempo de ejecución, tiene que servirse como estático: `public/vendor/kantoro-engine/` (18 MB, fuera del precache del service worker; se cachea al primer uso). Se copia kuromoji + IPADIC + `engine/*.js`; JMdict (16 MB) queda fuera hasta que haya pantalla de diccionario.

### 2026-12-02 · Formato del japonés en el contenido
`ja` lleva cada kanji marcado como `{base|lectura}` (p. ej. `{日本|にほん}は{初|はじ}めてです。`). Así la furigana dinámica sabe exactamente qué leer y el validador puede comprobar:
1. que no haya kanji sin marca,
2. que las lecturas de las marcas formen `kana`,
3. que la lectura del analizador de Kantoro coincida; si no (日本 → にっぽん, 何 → なに), el ítem lleva `readingOverride` con el motivo.

En speaking, las respuestas aceptadas incluyen también la forma escrita (con kanji), que se lee con el mismo analizador que la transcripción: si el ASR escribe 日本 y kuromoji lo lee にっぽん, no penaliza.

### 2026-12-02 · Normalización del speaking
La pronunciación sale del campo `pronunciation` de kuromoji (は partícula → ワ, ありがとう → アリガトー). Los números (cifras o kanji) se leen con `numberToKana` para que «1500円» y «千五百円» coincidan. Las equivalencias de vocal larga (おう≈おお, えい≈ええ) solo se aplican en hiragana: en katakana スペイン es ペ+イ.

### 2026-12-02 · Facetas de frase
Frase = `listen` (R2, L1) + `speak` (S1, S2, W1, W5, W3). Palabra = `recognize` (R1) + `listen` (L1) + `produce` (W2, S2).

### 2026-12-02 · Etapa f) para kana
El dictado en frase (f) está pensado para kanji. Para kana, f) es «escribe el kana que oyes» (solo audio, sin rōmaji); e) muestra el rōmaji si los ruedines están activos.

### 2026-12-02 · Matcher de trazos
Umbrales en `src/core/stroke/index.ts`. Dos ajustes respecto a la descripción del plan:
- la razón de longitudes se mide sobre el trazo **suavizado** (el temblor del dedo inflaba la longitud de trazos cortos);
- si un trazo encaja con el esperado pero un trazo **posterior** encaja claramente mejor (distancia < 50 %), se marca «orden incorrecto» (trazos paralelos de 三, 目…).
Resultado en tests sintéticos (kana + 80 kanji de 1º): ≥ 95 % de aceptación con ruido/escala/traslación, ≥ 95 % de rechazo de invertidos y permutados, < 50 ms por trazo.

### 2026-12-02 · Colocación
La fórmula del plan (p = 1/(1+e^−(θ−b)), K de 0,6 a 0,2) daba un 76 % de acierto de escalón en la simulación. Con la constante de escala habitual de la TRI (D = 1,7), parada mínima de 12 ítems y estimación final EAP (prior N(0, 1,2²)) se llega a ≥ 80 %. Hay que recalibrar con datos reales: la simulación supone que el modelo es correcto.

### 2026-12-02 · Margen final del ritmo
`nuevosHoy` planifica para terminar 14 días antes de la fecha objetivo (el mes 6 ya reserva repaso total). `simulate-learner`: rápido 440 (máx. 52 repasos/día), medio 440 (91), lento 440 (130).

### 2026-12-02 · Speaking en Android
En Android no se graba en paralelo para la escucha A/B: el reconocedor del sistema necesita el micrófono en exclusiva **[VERIFICAR en el spike 3]**. En escritorio sí.

### 2026-12-02 · Sin reconocimiento de voz
Si el navegador no tiene Web Speech, las lecciones sustituyen S1/S2 por dictado (W3) y, en repasos, el ejercicio de habla ofrece autoevaluación tras escuchar (cuenta como Hard).

### 2026-12-02 · v0.2: unidades cortas, pistas y explicaciones (feedback de Luis)
- **Unidades de ≤ 10 preguntas.** Una lección de 34 preguntas era demasiado para practicar en ratos cortos. Ahora cada lección se despliega en una ruta de 3–4 unidades: 語 vocabulario (presenta lo nuevo + R1/W2), 聴 listening (L1, L2, L5), 読 frases (R2, W1, W5) y 話 speaking (S1/S2, o dictado W3 sin micrófono). Lógica en `src/core/units`.
- **Superar y repetir.** Una unidad se supera con menos del 30 % de fallos (con 10 preguntas, ≤ 2). Las unidades de un tema se desbloquean en orden.
- **Una pista por pregunta** (`hintFor`): elimina 2 de 4 opciones, coloca la primera ficha, muestra el inicio de la palabra, el texto del audio o lo repite despacio. Usarla califica la tarjeta como Hard.
- **Explicación del error** (`explain`): qué significa lo correcto y a qué corresponde la opción elegida, la regla de la partícula (`content/grammar/particles.yaml`), la posición del orden que falló, el diff por moras con consejos, la diferencia del par mínimo, la lectura del precio.
- **Rōmaji opcional en Dōjō** (Ajustes). El build lo calcula con el analizador de Kantoro, pero la lectura sale de las marcas `{kanji|lectura}` (日本 → nihon, no nippon) y las partículas se escriben wa/o/e.
- **Grafías de cada unidad de vocabulario**: kana base (が → か, っ → つ) y kanji. Hasta 4 se muestran en verde/gris; si hay más, un icono 筆 con el porcentaje. Llevan a `#/fude/set/…`, desde donde «Siguiente» recorre solo ese conjunto. Los kanji de los temas fuera de 1º–3º (私, 英…) se añaden a `kanji/survival.json` para poder practicarlos.
- **Vocabulario aprendido** (`#/words`): palabras ya practicadas, por tema o tipo, con la ficha de diccionario de Kantoro (`Analyzer.explain`) precalculada en el build (`public/data/dict.json`), porque JMdict completo pesa 16 MB.
- El intercalado del 20–30 % dentro de la lección se elimina: lo cubre el Repaso FSRS.

### 2026-12-02 · v0.3: Fude por grupos y dibujo libre evaluado (feedback de Luis)
- **Grupos como en la escuela japonesa.** Kana por filas del 五十音: 清音 (あ行…わ行), 濁音 (が行, ざ行, だ行, ば行), 半濁音 (ぱ行) y 小さい字 (ゃゅょっ; en katakana también ー). Se añaden los 58 kana derivados con sus trazos de KanjiVG. Kanji de 1º en 20 grupos temáticos redactados (`content/kanji/groups-grade1.yaml`: números, días de la semana, cuerpo, posiciones…); 2º y 3º se agrupan por radical (familias de significado) en bloques de 3–5, en el orden de aprendizaje.
- **Conoce.** Kana: el kanji del que nace (安 → あ) y cómo (cursiva para hiragana, fragmento para katakana), el sonido, una mnemotecnia y palabras con el kana resaltado. Kanji: significado, etimología redactada para los 80 de 1º (`content/kanji/etymology.yaml`, review: pending; las discutidas lo dicen) y, para 2º–3º, una explicación generada desde KanjiVG (fono-semántico: qué parte da el significado y cuál el sonido; compuesto: sus partes); lecturas y palabras.
- **Traza.** Ver el orden → calcar con corrección trazo a trazo → dibujar el carácter entero sin guía. Lo dibujado se evalúa entero (`src/core/stroke/drawing.ts`): se normalizan posición y tamaño (se puede dibujar grande, pequeño o descentrado), se compara cada trazo con su plantilla (forma, extremos, dirección, segmentos) y se da un % de parecido y un diagnóstico por trazo (forma, dirección, orden, falta). Aprueba con ≥ 75 % y el número exacto de trazos; si no, se repite. En tests sintéticos aprueba ≥ 95 % de dibujos correctos con temblor, escala 0,6–1,1 y desplazamiento, suspende todos los que omiten un trazo, marca ≥ 95 % de trazos largos invertidos y ≥ 85 % de órdenes cambiados.
- **Practica** (`src/core/groups`): dos preguntas por grafo, de 5 tipos: falta el grafo en una palabra (elegirlo / dibujarlo) con el audio de la palabra, leer la palabra, decirla en voz alta (sin micrófono: reconocerla al oído) y reconocerla al oído. Las palabras priorizan las que solo usan grafos ya vistos (`byReadability`): en あ行 sale あい, no ぐあい. Palabras de kana en `content/kana/words.yaml` (≥ 2 por kana; ヲ, ヂ, ヅ se explican pero no tienen palabras de uso común).
- **空書き** pasa de dibujo sin corrección a dibujo evaluado con %.
- La ficha individual con etapas a–f (`#/fude/c/…`) se mantiene para repasar un carácter suelto (desde las grafías de Dōjō o el diccionario).

### 2026-12-02 · v0.3.1: «Cargando…» infinito en Android
**Causa.** La v0.3 sube la base de datos local a la versión 2 (tabla `groups`). IndexedDB no deja actualizarla mientras otra pestaña la tenga abierta, y Chrome para Android **congela** las pestañas en segundo plano: una pestaña antigua de KimiGo dormida no puede soltarla, así que la nueva se quedaba esperando para siempre. Reproducido con una pestaña que mantiene abierta la versión 1.

**Arreglo.**
- La app detecta el bloqueo (`db.on('blocked')`) y explica qué pasa («cierra las demás pestañas de KimiGo»); en cuanto se libera, sigue sola.
- Desde ahora cada pestaña suelta la base de datos y se recarga cuando otra versión necesita actualizarla (`versionchange`).
- Cualquier otro error de arranque se muestra con su mensaje y los botones Reintentar y Reparar (borra el service worker y la caché de la app, no el progreso).
- Test e2e que reproduce el bloqueo.
- **Regla:** evitar subir la versión de la base de datos salvo que haga falta de verdad; cuando se suba, avisarlo en las notas de la versión.

### 2026-12-02 · v0.3.2: Fude vacío («0 of 0») en el móvil
**Causa.** GitHub Pages tenía activos dos publicadores: el workflow `deploy.yml` (app compilada) y el antiguo «Deploy from a branch» (`main` tal cual, sin compilar). En cada push ganaba el último en terminar; cuando era el segundo, la web servía el código fuente, donde `data/groups.json` no existe. El móvil seguía abriendo la app gracias al service worker, pero los datos nuevos daban 404.

**Arreglo.** En Settings → Pages → Source hay que elegir **GitHub Actions** (solo el propietario puede hacerlo). Además: todos los JSON ligeros de `data/` van al precache (la app funciona sin conexión y no depende de la red para ellos) y Fude muestra un aviso con Reintentar/Reparar si no carga sus datos, en vez de quedarse vacío.

### 2026-12-02 · v0.4: cuenta con Google y progreso en la nube (Supabase)
- **Elección (de Luis):** Supabase frente a Google Drive appDataFolder, y cuenta **opcional**. El plan (§6.1) ya preveía Supabase para la sincronización.
- Proyecto `kimigo` (eu-west-3). Una sola tabla `progress (user_id, tbl, key, data jsonb, updated_at)` con RLS por usuario: guarda cada registro de IndexedDB tal cual, así que el esquema local puede evolucionar sin migraciones en el servidor. `updated_at` lo pone un trigger y sirve de cursor incremental.
- Fusión registro a registro sin perder progreso (ver `docs/auth-setup.md`). Los intentos llevan una clave global `dispositivo:uuid` (sin subir la versión de la base de datos local, para no repetir el bloqueo de la v0.3).
- El cliente de Supabase se carga de forma diferida (57 kB gzip) solo si hay sesión o se vuelve del login.
- Configuración de Google OAuth y URLs de vuelta: `docs/auth-setup.md` (pasos manuales del propietario).
- Tests: fusión (unidad), dos dispositivos contra una nube en memoria, y e2e del login (redirección PKCE, canje del código simulado y primera subida con la API REST interceptada).

### 2026-12-02 · v0.4.1: «ON CONFLICT DO UPDATE command cannot affect row a second time»
Los intentos guardados antes de la v0.4 no tenían clave global (`rk`), así que todos se subían con la clave «undefined» y Postgres rechazaba el lote. Ahora, al subir, a cada intento sin clave se le asigna una estable (y se guarda en el dispositivo), y ningún lote lleva claves repetidas. El test de sincronización simula la base antigua y una nube que rechaza duplicados igual que Postgres.

### 2026-12-02 · v0.4.2: Ajustes más aireado e invitación a instalar
- Ajustes: etiqueta encima del selector de idioma (que ocupa todo el ancho), casillas alineadas con su texto, y Exportar/Importar en dos columnas iguales con «Borrar todo el progreso» debajo ocupando el ancho de las dos.
- Instalación (PWA): al entrar, si el navegador permite instalar (Chrome en Android y escritorio: `beforeinstallprompt`) y no está instalada, una ventana propone instalarla con sus ventajas (acceso desde la pantalla de inicio, pantalla completa, sin conexión, arranque instantáneo, progreso más protegido). En iPhone/iPad, que no tienen ese aviso, explica «Compartir → Añadir a pantalla de inicio». «Ahora no» la pospone 14 días; en Ajustes queda «Instalar KimiGo en este dispositivo».

### 2026-12-05 · v0.5.0: tareas KG-01 a KG-06 (documento «KimiGo - Tareas, Modificaciones e Ideas»)
- **KG-01** Origen de los kana con la plantilla de tres partes del documento «Origen de hiragana y katakana» (Drive): qué kanji fue y qué significa, por qué ese kanji (su lectura en rōmaji: 安 an → a) y qué quedó de sus trazos. Katakana: qué trozo se conservó, cómo nació y si comparte kanji con su hiragana. Origen discutido (つ/ツ, ん/ン, ス) avisado. Datos en `content/kana/origin.yaml`; la lectura del kanji se ve bajo él en la tarjeta 安 → あ.
- **KG-02** は/へ/を como partícula en rōmaji: «konnichiwa», «konbanwa», «watashi wa», «kore o». El analizador ya lo detectaba; el conversor descartaba su lectura al no coincidir letra a letra con lo escrito. Test sobre los datos generados.
- **KG-03** On'yomi y Kun'yomi pulsables (ⓘ, subrayado punteado) con su explicación, en Conoce, en la ficha del carácter y en el diccionario.
- **KG-04 / KG-05** Etimologías de 四 y 五 reescritas con los matices del documento; chips de componentes con título, explicación de qué son y etiqueta «radical». Para kanji sin etimología redactada (2º–3º), la plantilla genérica ya no dice que el significado «sale de combinar sus partes»: las presenta como pista visual. **Causa adicional encontrada:** los JSON de kanji se cacheaban con CacheFirst sin versión, así que el móvil seguía mostrando datos de la v0.2 (sin etimologías). Ahora van al precache con revisión.
- **KG-06** 円 = «yen; redondo» con su explicación; `content/kanji/overrides.yaml` corrige ~90 palabras clave poco naturales de KANJIDIC2 (子 «chiquillo», 女 «femenino», 川 «arroyo», 天 «paraíso», 校 «exam»…) y añade notas culturales (円, 茶, 寺, 社, 宮, 酒, 漢). Vocabulario con explicación breve: sushi, soba, tempura, sake, té verde, yen, onsen, izakaya, konbini.
- **Pendiente (propuesto a Luis):** etimologías redactadas para los 360 kanji de 2º y 3º.

### 2026-12-05 · Etimologías de 2º y 3º, por tandas
Proceso por tanda: `npm run etymology:next` lista los siguientes kanji sin origen en el orden de los grupos de Fude, con tipo, componentes (* = fonético) y lecturas → se redacta el origen en `content/kanji/etymology.yaml` (ES + EN) con el criterio de 1º: qué dibujaba o cómo se combinan las partes, cómo se llegó al significado actual, qué parte da el sonido si es fono-semántico, y «discutido» / «explicación tradicional» cuando la etimología no es segura → `npm run data:build` y comprobación de cobertura. `review: pending` hasta revisión.
- Tanda 1 (0.5.1): grupos g2-1 a g2-9, 41 kanji. Cobertura 121/440.
- Tandas 2–4 (2º completo, 119 kanji) y 5–9 (3º completo, 200 kanji). **KG-04 completada (0.6.0): 440/440 kanji de 1º–3º con origen redactado** en ES y EN. Un test exige que todos lo tengan y que Conoce no muestre la plantilla genérica en estos cursos. Las explicaciones discutidas lo dicen («Discutido», «Explicación tradicional»); 畑 se marca como kanji creado en Japón (国字).
- Quedan con la explicación automática solo los ~25 kanji de fuera de 1º–3º que aparecen en carteles y temas (英, 約, 禁, 煙…).

### 2026-12-29 · v0.7.0: tareas KG-07 a KG-09 (documento «KimiGo - Tareas, Modificaciones e Ideas»)

**KG-07 · Letra escolar en Fude.** El trazado de Fude usaba la fuente del sistema (gótica de imprenta), cuyas formas no coinciden con la escritura a mano (き, さ, そ, り, ふ…). Ahora la plantilla y el carácter modelo usan una letra de estilo libro de texto (教科書体): un subconjunto de **Klee One** (OFL) generado en el build (`npm run font:build`, solo los caracteres de la app, `public/fonts/kyokasho.woff2`) con token `--font-hand`. Donde la imprenta y la mano difieren, la ficha lo explica con las dos formas lado a lado (`content/kana/print-forms.yaml`).

**KG-08 · Exámenes por sección.** Un examen por bloque (hiragana, katakana, kanji de 1.º, 2.º y 3.º) en `#/exam/:section`, bloqueado hasta completar todos los grupos de Fude de esa sección; el bloqueo muestra el progreso («faltan N grupos»). Composición, aprobado y cooldown en `src/core/exams/sections.ts` (puro, con tests); sin pistas ni rōmaji; los aprobados viven en `profile.exams` y la fusión de la nube conserva el aprobado más antiguo.

**KG-09 · Tres modos de Dōjō** (selector en `#/dojo`; el modo principal se marca y se puede cambiar; los tres se combinan y todo va al mismo repaso):
1. **Reto personal** (`#/dojo/reto`): meta (viajar, conversar, leer, anime, trabajo u otra) + fecha + minutos al día + días por semana. `planChallenge` compara las horas disponibles con las que suele pedir la meta (rangos de la encuesta de JEES y del PLAN §1) y da un veredicto (holgado · realista · exigente · muy ambicioso) con dos arreglos de un toque: subir los minutos o mover la fecha. La meta fija las metas de kanji y palabras del ritmo y ordena la ruta de temas. Sin meta, se ve la ruta de viaje de siempre con una invitación a definirla (los usuarios actuales no pierden su camino).
2. **Exámenes oficiales** (`#/dojo/jlpt`): investigación en `docs/official-exams.md`. Elección de Luis: **N5 completo y N4–N1 visibles** («Próximamente», con formato y puntuación). Ruta N5 en cuatro pasos (kana → ≥ 80 % de los 103 kanji N5 → 8 lecciones de gramática N5, tema `N5` con contenido original → simulacro). **Simulacro N5** con las tres pruebas, 67 preguntas originales (`content/jlpt/n5-mock.yaml`, `review: pending`), tiempos y puntuación del examen real; modo examen (cronómetro por parte, audio una sola vez) y práctica; revisión con transcripción y explicación. **Prueba de nivel** de 15 preguntas que coloca al alumno y puede abrir el simulacro sin hacer la ruta. Aproximaciones: el JLPT equipara notas con TRI; aquí cada sección se escala de forma lineal (se avisa en la pantalla). El tema `N5` no altera los grupos de kanji de Fude (`buildKanji` usa solo los temas de viaje) para no mover el progreso de nadie.
3. **Tema a medida con IA** (`#/dojo/ia`). Elección de Luis: **Supabase + clave de Claude**, con sesión iniciada y **5 lecciones al día**.
   - Función `supabase/functions/lesson-ai` (Deno): valida el token del usuario, reserva cupo de forma atómica (`ai_take_quota`, tabla `ai_usage` con RLS; se devuelve si la generación falla), llama a la Messages API con salida estructurada (JSON Schema en `src/core/ai/schema.ts`, copia exacta en la función, un test lo comprueba), con *fallback* del servidor ante rechazos y un presupuesto de 140 s (las funciones se cortan a los 150 s). La clave es el secreto `ANTHROPIC_API_KEY` de la función: nunca está en la app ni en el repositorio. Modelo por defecto: el Opus vigente con esfuerzo `medium`; se puede cambiar sin desplegar con `KIMIGO_AI_MODEL` / `KIMIGO_AI_EFFORT`. Pasos para activarla: `docs/ai-setup.md`.
   - La app vuelve a validar todo (`cleanLesson`, puro y con tests): descarta palabras sin kana puro, frases cuya furigana no reproduce el kana, fichas que no forman la frase; si no quedan al menos 4 palabras y 3 frases, la lección se rechaza. Lo válido se convierte en palabras, frases y lecciones normales de Dōjō, así que se practica con las mismas unidades (vocabulario, escucha, lectura, habla), entra en el repaso espaciado y cuenta para las metas. El diálogo se escucha con dos voces (tono distinto por interlocutor) y se puede oír línea a línea.
   - Las lecciones se guardan en la tabla local `ai` (Dexie v3) y se sincronizan como `tbl = 'ai'` (la restricción de `progress.tbl` se amplió en la migración `20261229000000_ai_usage.sql`).
   - Aviso visible: contenido generado con IA, comprobado automáticamente pero no revisado por una persona. Sin borrado por ahora (borrar en un dispositivo no se propaga a la nube y dejaría tarjetas huérfanas).

### 2026-12-29 · v0.8.0: KG-10 a KG-12

**KG-11/KG-12 · Audio.** Todo el audio de la app (altavoz, tortuga, escucha, diálogos de las lecciones con IA, simulacro) pasa por `src/engines/tts`, que usa la voz del sistema (speechSynthesis). En Chrome para Android no sonaba nada: cada `speak()` empezaba con `cancel()` y Android descarta la frase que llega justo después de cancelar. Además, la primera consulta de voces vuelve vacía. El motor ahora:
- cancela solo si hay algo sonando y espera 160 ms antes de hablar;
- espera (una vez, hasta 1,2 s) a que el sistema publique sus voces y acepta `ja-JP` y `ja_JP`, prefiriendo las locales;
- reanuda el sintetizador si quedó en pausa y guarda la frase en curso para que no la corte el recolector;
- «despierta» la voz en el primer toque (iOS);
- vigila que la frase empiece a sonar. Si no hay voz japonesa o no suena, aparece «¿No se oye nada? Cómo arreglarlo» bajo los botones, que lleva a la nueva tarjeta **Ajustes → Voz japonesa**: voz detectada, «Probar la voz» y pasos por sistema (volumen multimedia; Android: instalar los datos de voz japonesa de Google; iPhone: descargar Kyoko; ordenador).

Verificado con un speechSynthesis simulado con los dos fallos de Android: se oyen las 6 líneas del diálogo y el toque inmediato tras el audio automático. El audio pregenerado sigue pendiente del spike de TTS y sería la solución definitiva para dispositivos sin voz japonesa; no sirve para las lecciones con IA, que se crean en el momento.

**KG-11 · Rōmaji en lecciones con IA.** El contenido curado trae el rōmaji del build (motor de Kantoro). Las lecciones con IA nacen en el móvil, así que lo calcula la app con el mismo criterio: kuromoji, en el worker, segmenta y detecta partículas (は→wa, へ→e, を→o, también dentro de こんにちは por la pronunciación del analizador); la lectura de cada palabra sale de las marcas {base|lectura}; y el conversor de Kantoro (`romaji.js`, cargado en el worker) pasa el kana a rōmaji. La lógica de segmentación es pura y tiene tests (`src/core/jp/romaji.ts`). Sobre las 82 frases curadas coincide con el build en 75; las otras 7 solo difieren en espacios («yasui desu» frente a «yasuidesu»), y la forma separada es la de los libros de texto. Se calcula al crear la lección; las lecciones anteriores se completan y guardan la primera vez que se abren. Se muestra en el vocabulario, las frases, el diálogo y las unidades cuando el rōmaji está activado en Ajustes.

**KG-10 · Revisar pasos anteriores.** En las unidades de Dōjō, las de IA y el repaso hay un botón «‹ Paso anterior» junto a cerrar. El paso se ve tal como quedó: opción elegida y correcta, fichas o texto escrito, lo que se oyó en el habla y la explicación del error. No se puede responder ni continuar; el audio sí se puede volver a escuchar, pero no suena solo. Una franja indica «Revisando · solo lectura» con «Siguiente» y «Volver al paso actual». Revisar no llama a `onResult`, así que no cambia la nota, la racha ni el SRS. El paso actual sigue montado (oculto), por lo que no se pierde lo que estuvieras respondiendo ni se puede responder dos veces. En los exámenes no hay vuelta atrás. Las prácticas de grupos de Fude tienen su propio flujo y quedan fuera. El aviso de «no se oye» aparece solo después de pulsar un botón de audio, para no mover la pantalla mientras se dibuja o se responde.

**Prueba A/B del audio (temporal).** Para saber si el silencio viene del código o del teléfono, la publicación compila también la 0.6.0 (`scripts/build-legacy.sh <commit de la 0.6.0> v060`) y la sirve en `/KimiGo/v060/`. Esa copia usa otra base de datos (`kimigo-v060`) y tiene la nube desactivada, así que no ve ni toca el progreso real. La app actual excluye esa ruta de su service worker (`navigateFallbackDenylist`). Se retirará cuando termine la prueba.
