# KimiGo 君語: plan maestro de aprendizaje y desarrollo

> **KimiGo** (antes «Kantoro Juku»): app de japonés para hispanohablantes y angloparlantes, construida con Claude Code. Tiene dos módulos unidos por un sistema común de repaso, exámenes y progreso:
>
> - **Dōjō 道場**: ejercicios interactivos de lectura, escritura, listening y speaking, organizados por temas de viaje y niveles. El speaking se corrige con el mismo sistema de transcripción de Kantoro.
> - **Fude 筆**: aprendizaje de hiragana, katakana y kanji con trazado guiado. Sigue el orden escolar japonés, acelerado al ritmo que el usuario demuestre.
>
> Versión 1.1 · 2 de diciembre de 2026 · Luis + Claude · Identidad de marca en [docs/branding.md](branding.md) · Estado de cada fase en [§11.0](#110-estado-de-implementación)

---

## Índice

0. [Cómo usar este documento con Claude Code](#0-cómo-usar-este-documento-con-claude-code)
1. [Objetivo y expectativas realistas](#1-objetivo-y-expectativas-realistas)
2. [Principios pedagógicos y decisiones de diseño](#2-principios-pedagógicos-y-decisiones-de-diseño)
3. [Plan de aprendizaje de 6 meses](#3-plan-de-aprendizaje-de-6-meses)
4. [Currículo: niveles, temas y escritura](#4-currículo-niveles-temas-y-escritura)
5. [Producto: qué hace la app](#5-producto-qué-hace-la-app)
6. [Arquitectura técnica](#6-arquitectura-técnica)
7. [Datos, licencias y contenido](#7-datos-licencias-y-contenido)
8. [Evaluación del speaking](#8-evaluación-del-speaking)
9. [Motor de trazos](#9-motor-de-trazos)
10. [Algoritmos: repaso, ritmo, colocación y exámenes](#10-algoritmos-repaso-ritmo-colocación-y-exámenes)
11. [Fases de desarrollo](#11-fases-de-desarrollo)
12. [Calidad y métricas](#12-calidad-y-métricas)
13. [Riesgos y mitigaciones](#13-riesgos-y-mitigaciones)
14. [CLAUDE.md inicial](#14-claudemd-inicial)
15. [Prompts de arranque por fase](#15-prompts-de-arranque-por-fase)
16. [Fuentes](#16-fuentes)
17. [Registro de decisiones](#17-registro-de-decisiones)

---

## 0. Cómo usar este documento con Claude Code

1. ✅ Repo `luismvhv/KimiGo` creado. Este archivo es `docs/PLAN.md` y el bloque de la [sección 14](#14-claudemd-inicial) está en `CLAUDE.md` en la raíz.
2. **Una fase por sesión** ([sección 11](#11-fases-de-desarrollo)). Abre cada sesión con el prompt de la [sección 15](#15-prompts-de-arranque-por-fase).
3. Una fase solo está terminada cuando pasan sus **criterios de aceptación** y la *Definition of Done* general ([§12](#12-calidad-y-métricas)).
4. Lo marcado **[VERIFICAR]** son supuestos técnicos que se comprueban en un spike (Fase 0) antes de construir nada encima.
5. Si la realidad contradice el plan, se actualiza este documento y se anota en el [registro de decisiones](#17-registro-de-decisiones). No se improvisa en silencio.
6. Prioridad absoluta: **que la app esté en uso diario en ≤ 4 semanas**. El contenido se construye después, siempre unas 2 semanas por delante de tu progreso.

---

## 1. Objetivo y expectativas realistas

### 1.1 Objetivo

En 6 meses (diciembre 2026 → junio 2027):

- **Viajar por Japón desenvolviéndote al 100 % en japonés** en transporte, alojamiento, comida, compras, turismo, imprevistos y conversación con gente.
- **Leer con fluidez** kana y los kanji de los tres primeros cursos de primaria japonesa (440), y saber escribir los de los dos primeros (240).

### 1.2 Lo que dicen los datos

| Referencia | Dato |
|---|---|
| FSI (Foreign Service Institute, EE. UU.) | Japonés = categoría IV. ~2.200 h de clase hasta competencia profesional, contando con inmersión |
| Horas estimadas para el JLPT sin conocer kanji previamente | N5: 325–600 h · N4: 575–1.000 h · N3: 950–1.700 h |
| Equivalencia aproximada con el MCER | N5 ≈ A1–A2 · N4 ≈ A2 · N3 ≈ B1 |

Seis meses a 2,5–3 h/día son ≈ 450–540 h. Eso alcanza para un **N5 sólido y buena parte de N4 (≈ A2)**, pero no para fluidez general. Por eso el objetivo se define como **fluidez situacional**: dominar a fondo un ámbito acotado, el viaje. Es alcanzable con un A2 si todo el contenido se concentra en ese ámbito y se habla desde el primer día.

### 1.3 Condiciones para que funcione

1. **2,5 h/día de media.** Aproximadamente 1 h de app, 1 h de input (anime y series con cKantoro) y 30 min de speaking/shadowing. El mínimo para no perder el ritmo es 1,5 h.
2. **Personas reales desde el mes 2.** 1–2 conversaciones semanales de 30–45 min con nativos (tutor online o intercambio). La app prepara; las personas validan.
3. **MVP en uso en ≤ 4 semanas.** Si el desarrollo se come las horas de estudio, el plan fracasa ([§13](#13-riesgos-y-mitigaciones)).

Ningún plan garantiza un resultado. Este lo hace lo más probable posible: mide cada semana si vas en ritmo y ajusta la carga.

---

## 2. Principios pedagógicos y decisiones de diseño

| Evidencia o principio | Decisión en la app |
|---|---|
| La **práctica de recuperación** (autoevaluarse) y la **práctica espaciada** son las dos técnicas con "alta utilidad" en la revisión de Dunlosky et al. (2013). Recordar enseña más que releer | Todo es pregunta activa; nunca se "lee la ficha" sin más. Los repasos los programa FSRS. Hay más producción que elección múltiple |
| El **intercalado** tiene utilidad moderada | Cada lección mezcla un 20–30 % de ítems de temas anteriores |
| **~80 % de los kanji son fono-semánticos**: un radical aporta el significado y otro componente el sonido | Cada kanji se presenta descompuesto en componentes con nombre. Las **familias fonéticas** (青 → 晴 清 静 精) son mini-lecciones |
| **Orden escolar japonés**: primero pictogramas (山 川 日 月), luego compuestos. En cada curso se lee lo del curso y se escribe lo del anterior | Los niveles de escritura son los cursos de primaria (1年, 2年, 3年…). Se lee el curso N y se escribe el N-1 |
| Los niños japoneses aprenden cada kanji con orden de trazos, palabras de ejemplo, lectura y escritura a mano repetida | Cada kanji entra con 2–3 palabras de los temas. El trazado es obligatorio. Hay dictados dentro de frases, al estilo del 漢字テスト |
| Las lecturas on/kun se aprenden en palabras, no en listas | No hay tarjetas de "lecturas de X", solo tarjetas de palabras |
| **Input comprensible + output** | Integración con cKantoro (las palabras minadas pasan al SRS) y escenas de rol habladas |
| FSRS predice el olvido mejor que SM-2 o Leitner | Repasos con `ts-fsrs` (MIT) y retención objetivo de 0,90 |
| La motivación depende de ver el progreso y tener metas cortas | Mapa de viaje por Japón, sellos de estación (駅スタンプ), racha con protector y semáforo de "vas en ritmo" |
| Equivocarse es parte de aprender | Sin "vidas" ni castigos. El error programa un repaso y da una explicación |

---

## 3. Plan de aprendizaje de 6 meses

### 3.1 Metas finales (junio 2027)

| Área | Meta |
|---|---|
| Kana | Lectura automática (< 1 s/carácter) y escritura correcta de los 46 hiragana + 46 katakana básicos, con dakuten, yōon (きゃ), っ, vocales largas y ー |
| Kanji | **440 de lectura** (1º–3º de primaria) y **240 de escritura** (1º–2º), más ~40 de señalización de supervivencia (solo lectura) |
| Vocabulario | 1.200–1.500 palabras activas, concentradas en los 18 temas de viaje |
| Gramática | Formas ます y llana, forma て, ~たい, ~てください, ~てもいいですか, ~ている, ~たことがある, ~から/~ので, potencial, ~と思います, ~たら, y comprensión pasiva del keigo de servicio |
| Speaking | Superar las escenas de rol de los 18 temas con ≥ 85 % de precisión de transcripción, sin rōmaji ni furigana en los kanji aprendidos |
| Validación externa | Aprobar un simulacro N5 en el mes 3 y sacar ≥ 60 % en un simulacro N4 en el mes 6. El examen JLPT real es opcional |

### 3.2 Hoja de ruta mensual

| Mes | Fude (escritura) | Dōjō (temas, ver [§4.2](#42-los-18-temas-de-viaje)) | Gramática | Hito |
|---|---|---|---|---|
| **1** (dic–ene) | Sem. 1: 運筆 + hiragana · Sem. 2: hiragana completo, dakuten, yōon, っ · Sem. 3: katakana · Sem. 4: primeros 30 kanji de 1º (números, días de la semana, 人 口 目 山 川 上 下 大 小…) | T1 Saludos · T2 Presentarse · T3 Números y dinero · T13 Estrategias | です/ます, は, か, の, を, これ/それ/あれ | Examen de kana |
| **2** | Resto de 1º (50) + 40 de señalización (solo lectura) | T4 Horas y fechas · T8 Restaurante · T9 Konbini y compras | Verbos ます (presente, pasado, negativo), ~たい, ~をください, adjetivos い/な | **10級** (1º completo) |
| **3** | 2º, primera mitad (80 lectura) · escritura de 1º | T5 Transporte · T6 Direcciones · T7 Alojamiento | Forma て, ~てください, ~てもいいですか, あります/います, に/で | **Simulacro N5** |
| **4** | 2º, segunda mitad (80 lectura) · escritura de 1º completa | T10 Turismo · T15 Aficiones · T14 Planes e invitaciones | Forma llana, ~ませんか/~ましょう, ~ている, ~たことがある | **9級** (2º) |
| **5** | 3º, primera mitad (100 lectura) · escritura de 2º | T12 Salud y emergencias · T17 Reservas y teléfono · T16 Keigo de servicio | ~から/~ので, ~と思います, ~なければなりません, potencial | — |
| **6** | 3º, segunda mitad (100 lectura) · escritura de 2º completa · repaso total | T18 Leer el entorno · T11 Tiempo y estaciones · **Viaje virtual** (10 días simulados encadenando escenas) | ~たら, ~とき, repaso general | **8級** (3º) · **simulacro N4** · examen final del viaje |

Ritmo resultante de kanji: unos 2,5–3,5 nuevos al día de media. El ritmo real lo ajusta la app según tu retención ([§10.2](#102-ritmo-adaptativo-de-ítems-nuevos)).

### 3.3 Día tipo (2,5 h)

| Bloque | Min | Dónde |
|---|---|---|
| Repasos FSRS (todo lo vencido) | 15–20 | KimiGo → Repaso |
| Escritura nueva (kana o kanji del día, con trazado) | 15 | KimiGo → Fude |
| Lección del tema (4 destrezas) | 20 | KimiGo → Dōjō |
| Escena de rol hablada + shadowing | 10 | KimiGo → Dōjō |
| Input: anime o serie con cKantoro, minando 5–10 palabras | 60 | cKantoro |
| Escucha pasiva (audios de la app en el transporte, etc.) | 15–30 | KimiGo → modo audio |

- **Semana:** 5–6 días así y 1 día ligero (solo repasos). El domingo, **repaso mixto semanal** (15 min de todo lo anterior).
- **Desde el mes 2:** 1–2 sesiones por semana con un nativo, usando como guion la escena de rol de esa semana.

### 3.4 Control semanal

Cada domingo la app compara los kanji y palabras aprendidos con el objetivo, mira la retención real, los minutos y las escenas superadas. Con eso muestra un semáforo (🟢 en ritmo · 🟡 algo atrás · 🔴 atrás) y propone un ajuste concreto, por ejemplo "+1 kanji/día" o "pausar temas nuevos una semana". Dos semanas seguidas en 🔴 obligan a revisar el plan y anotarlo en el [§17](#17-registro-de-decisiones).

---

## 4. Currículo: niveles, temas y escritura

### 4.1 Niveles

Hay **dos ejes independientes**, porque puedes leer kanji de 2º y seguir en el nivel básico de "emergencias".

**A) Nivel de escritura (global)**, por cursos japoneses y con los nombres de grado del Kanken:

| Nivel | Curso | Kanji nuevos (lectura) | Escritura exigida | Kanken |
|---|---|---|---|---|
| 入門 Kana | Inicio de 1º | — | Kana | — |
| 1年 | 1º | 80 | Kana | 10級 |
| 2年 | 2º | +160 (240) | 1º | 9級 |
| 3年 | 3º | +200 (440) | 2º | 8級 |
| 4年 · 5年 · 6年 | 4º–6º | +202 · +193 · +191 (1.026) | 3º · 4º · 5º | 7級 · 6級 · 5級 (fuera de los 6 meses) |

**B) Nivel por tema**: cuatro escalones por tema, alineados con el JF Standard / MCER:

| Escalón | Qué significa | MCER aprox. | Escritura mínima | Registro |
|---|---|---|---|---|
| ★1 Supervivencia | Frases fijas; entender lo esencial | A1 | Kana | です/ます |
| ★2 Básico | Combinar frases; preguntas y respuestas simples | A1+ | 1年 | です/ます |
| ★3 Autónomo | Resolver la situación completa, imprevistos incluidos | A2 | 2年 | です/ます + entender forma llana |
| ★4 Natural | Charla, registro adecuado, entender el keigo de servicio | A2+ | 3年 | Llana con amigos, cortés con el personal |

**Furigana dinámica.** Un ejercicio solo muestra sin ayuda los kanji que ya sabes leer (estabilidad FSRS de la faceta de lectura ≥ 7 días). El resto lleva furigana. Así los dos módulos quedan conectados: cada kanji que aprendes en Fude hace desaparecer su furigana en Dōjō.

### 4.2 Los 18 temas de viaje

Diseñados con dos referencias: el enfoque por temas y *can-do* de la Japan Foundation (Marugoto / JF Standard, A1–B1) y las situaciones reales de un viaje. El usuario elige qué temas activar (máximo 2 a la vez). La app recomienda un orden ([§3.2](#32-hoja-de-ruta-mensual)).

| # | Tema | Situaciones (can-do) | Frases ancla de ejemplo |
|---|---|---|---|
| T1 | Saludos y cortesía 挨拶 | Saludar según la hora, agradecer, disculparse, despedirse, llamar la atención | おはようございます。/ すみません。/ ありがとうございます。/ 失礼します。 |
| T2 | Presentarse 自己紹介 | Nombre, país, ciudad, estudios o trabajo, motivo del viaje | スペインから来ました。/ エンジニアです。/ 日本は初めてです。 |
| T3 | Números, dinero y contadores 数とお金 | Precios, cantidades, contadores (つ, 人, 枚, 本, 杯) | いくらですか。/ 二つください。/ 千五百円です。 |
| T4 | Horas, fechas y horarios 時間 | Hora, días, horarios de apertura, quedar | 何時までですか。/ 月曜日は休みです。 |
| T5 | Transporte 交通 | Billetes, tarjeta IC, andén, transbordos, shinkansen (指定席/自由席), taxi | 京都までの切符を一枚ください。/ この電車は新宿に止まりますか。/ 何番線ですか。 |
| T6 | Direcciones 道案内 | Preguntar y entender indicaciones, puntos de referencia | 駅はどこですか。/ まっすぐ行って、二つ目の角を右です。 |
| T7 | Alojamiento 宿泊 | Check-in/out, problemas en la habitación, ryokan, onsen, consigna | 予約しているガルシアです。/ 荷物を預かってもらえますか。 |
| T8 | Restaurante e izakaya 食事 | Entrar, pedir, recomendaciones, alergias y dieta, pagar | おすすめは何ですか。/ えびのアレルギーがあります。/ お会計お願いします。 |
| T9 | Konbini y compras 買い物 | Bolsa, calentar comida, tarjeta o efectivo, tax-free, tallas, probarse ropa | 袋はいりません。/ カードで払えますか。/ 試着してもいいですか。 |
| T10 | Turismo y cultura 観光 | Entradas, horarios, fotos, normas de templos y santuarios | 写真を撮ってもいいですか。/ 大人二枚お願いします。 |
| T11 | Tiempo y estaciones 天気・季節 | Small talk sobre el tiempo, planes según el clima | 今日は暑いですね。/ 明日は雨が降るそうです。 |
| T12 | Salud y emergencias 緊急 | Farmacia, síntomas, objetos perdidos, pedir ayuda, 交番 | 頭が痛いです。/ 財布をなくしました。/ 救急車を呼んでください。 |
| T13 | Estrategias de comunicación 会話のストラテジー | No entender, pedir que repitan o hablen despacio, "¿cómo se dice…?", confirmar | もう一度お願いします。/ ゆっくり話してください。/ 「X」は日本語で何と言いますか。 |
| T14 | Planes e invitaciones 誘う | Invitar, aceptar o rechazar con tacto, quedar | 一緒に飲みに行きませんか。/ 今日はちょっと…。 |
| T15 | Aficiones y gustos 趣味 | Anime, música, comida, deporte; preguntar y opinar | アニメが好きです。/ 最近何を見ていますか。 |
| T16 | Keigo de servicio (comprensión) 接客敬語 | Entender lo que te dice el personal y responder sencillo | いらっしゃいませ / 少々お待ちください / かしこまりました / 温めますか / 袋はご利用ですか / ポイントカードはお持ちですか |
| T17 | Reservas y teléfono 予約・電話 | Reservar, cambiar o cancelar, también por teléfono | 今晩七時に二人で予約したいんですが。 |
| T18 | Leer el entorno 標識・メニュー | Carteles, menús, horarios, máquinas de billetes | (lectura) 出口 · 入口 · 禁煙 · 営業中 · 準備中 · お手洗い |

**Kanji de supervivencia (~40, solo lectura, mes 2):** 出口 入口 男 女 円 上 下 東 西 南 北 駅 線 番 改札 乗 降 禁煙 非常口 営業中 準備中 押 引 無料 料金 税込 階 指定席 自由席 薬 病院 交番 お手洗い 化粧室 予約 現金. Se reconocen como palabras o carteles, sin escritura. Se reintegran en su curso escolar cuando llega.

**Pares mínimos importantes para el viaje** (listening y speaking): びょういん 病院 / びよういん 美容院 · おばさん / おばあさん · きて / きって · ビル / ビール · ここ / こうこう.

### 4.3 Escritura: la secuencia japonesa, acelerada

| Paso | Qué hace un niño japonés | Cómo lo hace Fude (acelerado) |
|---|---|---|
| 0. 運筆 | Practica trazos (líneas, curvas) antes de las letras | 1 sesión de calentamiento: rectas, curvas, とめ・はね・はらい |
| 1. Hiragana | Lo aprende en 1º con mucha repetición escrita | Grupos de 5–6 ordenados por facilidad de trazo y luego consolidados en la tabla 五十音. Cada kana muestra su **kanji de origen** (安→あ, 以→い, 加→か), una mnemotecnia, audio y las 6 etapas de escritura |
| 2. Ortografía de 1º | Vocales largas, yōon, sokuon, ん, partículas は/へ/を | Microlecciones con pares mínimos en audio (おばさん/おばあさん, きて/きって) |
| 3. Katakana | También en 1º, con palabras extranjeras | Emparejado con el hiragana del mismo origen (か/カ 加, り/リ 利). Se practica con préstamos (テレビ, コーヒー, アニメ) y combinaciones extendidas (ティ, ファ) |
| 4. Kanji | 80 en 1º, 160 en 2º, 200 en 3º… con palabras y escritura | Dentro de cada curso, orden por **dependencia de componentes** (los componentes van antes que los kanji que los contienen) y por frecuencia en los temas activos. Familias fonéticas agrupadas |
| 5. Pruebas | 漢字テスト: frases con huecos para escribir el kanji | Examen de 級 por curso ([§10.4](#104-exámenes)) |

**Etapas de escritura de cada carácter** (también para kana):

| Etapa | Nombre | Ayuda | Se supera cuando… |
|---|---|---|---|
| a | 書き順 Ver | Animación trazo a trazo con flechas y números | Se ha visto entera una vez |
| b | なぞり Calcar | Guía sólida debajo; corrección trazo a trazo | Todos los trazos son correctos |
| c | うすい Guía tenue | Guía al 20 % y solo el primer trazo marcado | Correcto con ≤ 1 pista |
| d | 見て書く Copiar | Modelo al lado, casilla vacía | Correcto con ≤ 1 pista |
| e | 思い出して書く Recordar | Solo el sonido (kana) o la palabra y su significado (kanji) | Correcto sin pistas |
| f | 文中の書き取り Dictado en frase | Frase con hueco: 「あしたは＿＿（やま）にいきます。」 | Correcto sin pistas → entra en el SRS |

**Aceleración:** si aciertas a la primera la etapa e) de un carácter nuevo, se saltan b–d. Si fallas dos veces una etapa, vuelves a la anterior. Hay un modo opcional **空書き** (escribir en el aire, como en clase): el carácter grande en pantalla completa y a dedo, sin corrección. Sirve para fijar el orden de trazos.

**Ficha de kanji:** forma y tipo (pictograma, compuesto o fono-semántico) · componentes con nombre en ES/EN · familia fonética con sus miembros ya aprendidos · palabra clave en ES/EN · 2–3 palabras de tus temas · mnemotecnia editable (la tuya pesa más que la sugerida) · orden de trazos.

### 4.4 Gramática por escalón

| Escalón | Patrones |
|---|---|
| ★1 | です/ですか · Nは Nです · これ/それ/あれ · Nをください · Nはどこですか · いくらですか · すみません |
| ★2 | Verbos ます/ません/ました/ませんでした · ~たいです · に/で/へ/を/と · adjetivos い/な · あります/います · ~から (porque) |
| ★3 | Forma て · ~てください · ~てもいいですか · ~ています · ~ませんか/~ましょう · ~たことがあります · ~んですが (para introducir una petición) |
| ★4 | Forma llana en conversación · ~と思います · ~そうです (oído) · ~なければなりません · potencial · ~たら/~とき · comprensión del keigo de servicio |

---

## 5. Producto: qué hace la app

### 5.1 Mapa de pantallas

```
Hoy (plan del día) ── Dōjō (temas → lecciones → escenas)
     │                Fude (kana → kanji por curso → ficha → trazado)
     │                Repaso (sesión FSRS mixta)
     │                Exámenes (colocación · ascenso · 級 · semanal · simulacros)
     └─ Progreso (mapa del viaje, sellos, informe semanal) · Diccionario (motor Kantoro) · Ajustes · Créditos
```

### 5.2 Dōjō: catálogo de ejercicios

| Id | Destreza | Ejercicio | Corrección |
|---|---|---|---|
| R1 | Lectura | Palabra (kana/kanji) → significado | Elección o escritura del significado |
| R2 | Lectura | Frase → traducción (elegir entre 4) | Elección |
| R3 | Lectura | Cartel, menú u horario realista (maqueta HTML) → pregunta | Elección |
| R4 | Lectura | Mini-texto graduado (3–8 frases) con preguntas | Elección / respuesta corta |
| R5 | Lectura | Leer sin furigana → comprobar | Autoevaluación verificada por R1 |
| W1 | Escritura | Construir frase con fichas (orden y partículas) | Exacta, con variantes aceptadas |
| W2 | Escritura | Teclear en japonés (rōmaji → kana con WanaKana) | Normalizada a kana |
| W3 | Escritura | Dictado: audio → escribir en kana | Distancia de edición en moras |
| W4 | Escritura | Escribir a mano la palabra (pasa a Fude) | Motor de trazos |
| W5 | Escritura | Completar partícula o conjugación | Exacta |
| L1 | Listening | Audio → significado | Elección |
| L2 | Listening | Pares mínimos (病院/美容院, きて/きって) | Elección |
| L3 | Listening | Diálogo → preguntas de comprensión | Elección |
| L4 | Listening | Keigo de servicio: "¿qué te están preguntando?" | Elección |
| L5 | Listening | Números, horas y precios al oído | Escritura numérica |
| L6 | Listening | Velocidad variable (0,8× · 1× · 1,2×) en cualquier L | — |
| S1 | Speaking | Shadowing: escuchar y repetir | Transcripción ([§8](#8-evaluación-del-speaking)) |
| S2 | Speaking | Leer en voz alta una frase escrita | Transcripción |
| S3 | Speaking | Traducir y decir (ES/EN → JA oral) | Transcripción contra respuestas aceptadas |
| S4 | Speaking | Responder a una pregunta en audio | Respuestas aceptadas + palabras clave |
| S5 | Speaking | **Escena de rol** ramificada de 4–8 turnos (personal del hotel, camarero, amigo) | Por turno, como S4 |
| S6 | Speaking | Pares mínimos productivos (decir びょういん, no びよういん) | Conjunto cerrado |

**Estructura de una lección (v0.2):** la lección es una sección del tema que se despliega en una **ruta de unidades cortas** (≤ 10 preguntas, 3–5 min): 語 vocabulario (presentación + R1/W2) → 聴 listening (L1, L2, L5) → 読 frases (R2, W1, W5) → 話 speaking (S1/S2; sin micrófono, dictado W3). Cada unidad se supera con menos de 3 fallos de 10; si no, se repite. Una pista por pregunta (cuenta como Hard en FSRS) y explicación del porqué en cada error. El intercalado lo cubre el Repaso.

**Estructura original de una lección (~20 min, sustituida en v0.2):**

1. Presentación de 5–8 ítems nuevos con audio, imagen o emoji y contexto.
2. Práctica guiada: reconocer → comprender → producir (R/L → W → S).
3. Escena de rol (S5) que usa lo nuevo.
4. Repaso intercalado: 20–30 % de ítems de temas anteriores elegidos por menor retención.
5. Cierre con resumen y lo que entra en el SRS.

### 5.3 Fude: aprendizaje de la escritura

- **Ruta por grupos (v0.3):** cada grupo es una fila del 五十音 (あ行, か行… が行, ぱ行, 小さい字) o un grupo de 3–5 kanji. Para cada grafo: **Conoce** (origen: kanji del que viene el kana o lo que dibujaba el kanji; significado o sonido; palabras) → **Traza** (animación → calco con corrección trazo a trazo → dibujo libre evaluado por % de parecido hasta aprobar). Con todos dibujados, **Practica** con palabras (grafo que falta: elegirlo y dibujarlo; leer la palabra; decirla en voz alta; reconocerla al oído). Se supera con < 30 % de fallos.
- **Ruta Kana:** 運筆 → hiragana en grupos → ortografía de 1º → katakana emparejado → examen de kana.
- **Ruta Kanji:** curso 1年 → 2年 → 3年… Cada sesión trae N kanji nuevos (ritmo adaptativo) más los repasos de escritura del curso anterior.
- **Familias fonéticas:** cuando ya conoces dos miembros de una familia, aparece una tarjeta de "descubrimiento". Por ejemplo, 青 (セイ) → 晴 清 静 精, o 反 (ハン) → 坂 板 飯 返. Al llegar un miembro nuevo, la app te pregunta antes "¿cómo crees que se lee?" (predicción de la lectura on).
- **Rōmaji como ruedines:** solo durante la ruta Kana. Se desactiva solo al superar el examen de kana; el usuario puede volver a activarlo, pero queda registrado.

### 5.4 Repaso y reciclaje

Cada ítem tiene **facetas**, y cada faceta es una tarjeta FSRS:

| Tipo de ítem | Facetas |
|---|---|
| Kana | leer (ver → sonido) · escribir (sonido → trazar) |
| Kanji | significado (ver → palabra clave) · escribir (palabra/frase → trazar). Las lecturas se repasan a través de las palabras |
| Palabra | reconocer (JA → ES/EN) · producir (ES/EN → JA tecleado o hablado) · oír (audio → significado) |
| Frase | oír · decir |
| Patrón gramatical | completar (cloze) |
| Palabra minada en cKantoro | reconocer · oír |

- **Calificación implícita:** no hay botones de "fácil/difícil" salvo en el modo tarjeta. La nota sale del ejercicio ([§10.1](#101-fsrs)).
- **Sanguijuelas** (≥ 8 fallos): se apartan y reciben un tratamiento especial: mnemotecnia nueva, descomposición en componentes y contraste con el carácter o palabra con el que se confunden.
- **Temas dormidos:** si llevas más de 14 días sin tocar un tema superado, se inserta un mini-quiz de 5 ítems en el plan del día.
- **Repaso mixto semanal:** 15 min con ítems de todos los temas y cursos, elegidos por menor retención estimada.

### 5.5 Exámenes

| Examen | Cuándo | Contenido | Aprobado |
|---|---|---|---|
| **Colocación inicial** | Primer uso | Adaptativo, 15–25 ítems: kana, kanji por curso y ★ por tema ([§10.3](#103-colocación-adaptativa)) | Asigna nivel de escritura y ★ por tema |
| **Colocación por tema** | Al activar un tema | Adaptativo, 10–15 ítems | Puede saltar ★1–★2 |
| **Ascenso de escalón** | Al completar las lecciones de un ★ | 30–40 ítems: 25 % lectura, 20 % escritura, 25 % listening, 30 % speaking (escena incluida) | Total ≥ 80 % y cada destreza ≥ 70 % |
| **Examen de 級** | Al completar un curso de kanji | Lectura de palabras, dictado en frase, orden de trazos, componentes | ≥ 80 % lectura y ≥ 70 % escritura |
| **Repaso mixto semanal** | Domingo | 15 min intercalados | Sin aprobado: alimenta el informe |
| **Simulacro JLPT** | Meses 3 (N5) y 6 (N4) | Vocabulario, gramática, lectura y escucha con formato inspirado en el JLPT (no oficial) | N5 ≥ 60 % / N4 ≥ 60 % |
| **Viaje virtual** | Mes 6 | 10 días simulados encadenando escenas de todos los temas | ≥ 80 % de escenas al primer intento |

**Reglas comunes:** si suspendes, se puede repetir a las 24 h. Los ítems fallados pasan a "Again" en el SRS. Siempre se muestra un diagnóstico por destreza y por tipo de error.

### 5.6 Motivación

- **Mapa de la ruta:** cada tema es una estación de una ruta por Japón (Tokio → Hakone → Kioto → Nara → Osaka → Hiroshima…). Cada ★ superado da un **sello de estación** (駅スタンプ) coleccionable: un círculo ámbar, la «yema» de KimiGo ([branding](branding.md)).
- **Racha** con meta diaria en minutos y un protector por semana.
- **"Vas en ritmo":** indicador de días de adelanto o retraso respecto al objetivo de 6 meses.
- **Informe semanal** ([§3.4](#34-control-semanal)).
- **Modos:** *calma* (−40 % de nuevos) y *turbo* (+40 % de nuevos, solo si la retención es ≥ 0,90).
- Sin vidas ni penalizaciones.

### 5.7 Para hispanohablantes y angloparlantes

- Interfaz en ES (por defecto) y EN. Todo el contenido lleva glosas en ES y en EN.
- **Consejos según la lengua materna**, que aparecen cuando la app detecta el error:
  - **ES:** las 5 vocales coinciden (ventaja). Las dificultades son las vocales largas frente a las cortas, っ, つ, ず/ざ (el español no tiene /z/), ふ y la variación de ん.
  - **EN:** no diptongar (e → "ei", o → "ou"), no reducir vocales átonas y usar la r batida.
- Rōmaji Hepburn, solo en la fase Kana.

---

## 6. Arquitectura técnica

### 6.1 Stack

| Capa | Elección | Por qué |
|---|---|---|
| App | **PWA**: Vite + TypeScript estricto + Preact (+ Signals) | Igual que Kantoro: instalable en Android, sin tiendas. Preact es ligero en móvil |
| Estado persistente | IndexedDB con **Dexie** | Local-first, sin servidor, funciona offline |
| Copias | Exportar/importar JSON + recordatorio semanal; `navigator.storage.persist()` | Evitar que el navegador borre el progreso |
| SRS | **ts-fsrs** (MIT) | FSRS mantenido y tipado |
| Motor japonés | **Motor de Kantoro** (kuromoji + JMdict + KANJIDIC2 + rōmaji) en un Web Worker | Ya está hecho y probado; mismo analizador para corregir |
| Teclado | **WanaKana** (MIT) para rōmaji → kana | Estándar de facto |
| Voz → texto | Los 3 motores de Kantoro detrás de una interfaz común | El que ya usas |
| Texto → voz | Audio pregenerado en build (opus) + `speechSynthesis` ja-JP como reserva | Calidad constante y offline |
| Trazos | Motor propio sobre **KanjiVG** (Pointer Events + canvas + SVG) | Una sola fuente de datos para kana y kanji |
| Tests | Vitest (unidad) + Playwright (e2e con viewport de móvil) + validador de contenido | — |
| Despliegue | GitHub Pages en `luismvhv.github.io/KimiGo/` (workflow `deploy.yml`) | Mismo origen que Kantoro (`luismvhv.github.io`), así que pueden compartir IndexedDB ✅ (ver decisiones) |

Se descarta un backend en el MVP. **v0.4:** sincronización opcional entre dispositivos con Supabase (login con Google, tabla `progress` con RLS, fusión registro a registro); ver `docs/auth-setup.md`.

### 6.2 Estructura del repo

```
KimiGo/
├─ CLAUDE.md
├─ docs/
│  ├─ PLAN.md                 ← este documento
│  ├─ decisions.md            ← registro de decisiones y resultados de spikes
│  └─ content-guide.md        ← guía de estilo del contenido japonés
├─ public/vendor/kantoro-engine/ ← copia del motor de Kantoro (no editar; npm run engine:sync)
├─ data-src/                  ← fuentes crudas (KanjiVG, KANJIDIC2, JMdict, Tatoeba); en .gitignore si pesan
├─ scripts/
│  ├─ build-kana.ts           build-kanji.ts       build-phonetic-families.ts
│  ├─ build-data.ts (kana, kanji, trazos, familias, orden y temas en un solo paso)
│  ├─ fetch-sources.ts        validate-content.ts  sync-engine.ts
│  ├─ simulate-learner.ts     make-icons.ts        (gen-audio.ts: pendiente del spike de TTS)
├─ content/
│  ├─ kana/mnemonics.yaml     ← mnemotecnias (el orden de grupos está en src/core/kana/table.ts)
│  ├─ survival.yaml           ← kanji de supervivencia (palabras de carteles)
│  ├─ kanji-overrides.yaml    ← palabras clave ES/EN, mnemotecnias, correcciones
│  ├─ phonetic-families.yaml  ← familias curadas
│  └─ themes/T08-restaurante/{meta.yaml, star1.yaml, star2.yaml, scenes/*.yaml}   ← `ja` con marcas {kanji|lectura}
├─ public/
│  ├─ data/                   ← JSON generados (kana, kanji, trazos, temas)
│  └─ audio/                  ← audio generado (hash.opus)
├─ src/
│  ├─ core/                   ← lógica pura y testeada
│  │  ├─ srs/  pace/  placement/  exams/  planner/  exercises/  sim/  jp/  kana/
│  │  ├─ stroke/              ← matcher de trazos
│  │  ├─ speech-eval/         ← normalización + alineación de moras
│  │  └─ content/             ← tipos y schemas zod
│  ├─ engines/
│  │  ├─ asr/                 ← webspeech.ts · cloud.ts · vosk.ts · index.ts
│  │  ├─ tts/                 ← player.ts · synth-fallback.ts
│  │  └─ jp/                  ← cliente del worker del motor Kantoro
│  ├─ db/                     ← Dexie: tablas, migraciones, backup
│  ├─ app/                    ← capa de aprendizaje (store con signals, datos, registro de resultados)
│  ├─ ui/                     ← componentes Preact
│  │  ├─ today/  dojo/  fude/  review/  exams/  progress/  settings/  shared/
│  ├─ i18n/                   ← es.json · en.json
│  └─ main.tsx
└─ tests/{unit,e2e}/         ← unidad (Vitest), e2e (Playwright, viewport Pixel 7) y conjunto dorado de voz
```

### 6.3 Modelo de datos (TypeScript)

```ts
type Lang = 'es' | 'en';
type Gloss = Record<Lang, string>;
type Skill = 'reading' | 'writing' | 'listening' | 'speaking';
type Star = 1 | 2 | 3 | 4;
type Grade = 0 | 1 | 2 | 3 | 4 | 5 | 6;           // 0 = kana

interface KanaItem   { id: string; char: string; script: 'hira' | 'kata'; romaji: string;
                       originKanji: string; group: number; mnemonic: Gloss; audio: string; }
interface KanjiItem  { id: string; char: string; grade: Grade; strokes: number;
                       keyword: Gloss; type: 'pictograph' | 'ideograph' | 'phonosemantic' | 'other';
                       components: { char: string; name: Gloss; role?: 'semantic' | 'phonetic' }[];
                       phoneticFamily?: string; on: string[]; kun: string[];
                       words: string[];                  // ids de WordItem
                       mnemonic?: Gloss; survival?: boolean; }
interface WordItem   { id: string; surface: string; kana: string; gloss: Gloss; pos: string;
                       themes: string[]; star: Star; kanji: string[]; audio: string;
                       jmdictId?: number; source: 'curated' | 'kantoro-mined'; }
interface PhraseItem { id: string; ja: string; kana: string; gloss: Gloss;
                       accepted: string[];               // variantes válidas, en kana
                       keyWords?: string[];              // para respuestas libres (S4)
                       theme: string; star: Star; audio: { f?: string; m?: string; slow?: string }; }
interface PatternItem{ id: string; pattern: string; explanation: Gloss; examples: string[]; star: Star; }

interface Scene      { id: string; theme: string; star: Star; title: Gloss;
                       turns: SceneTurn[]; }              // grafo de turnos
interface SceneTurn  { id: string; npc: { ja: string; audio: string; gloss: Gloss };
                       expect: { accepted: string[]; keyWords?: string[]; next: string }[];
                       fallback: { hint: Gloss; next?: string }; }

type Facet = 'read' | 'write' | 'meaning' | 'recognize' | 'produce' | 'listen' | 'speak' | 'cloze';
interface CardRow    { id: string; itemId: string; facet: Facet; fsrs: import('ts-fsrs').Card;
                       lapses: number; leech: boolean; }
interface Attempt    { id: string; cardId?: string; exerciseType: string; skill: Skill;
                       correct: boolean; score: number; ms: number; hints: number; at: number;
                       detail?: unknown; }          // diff de moras, trazos fallidos…
interface ThemeProgress { theme: string; star: Star; lessonsDone: string[]; examPassed: Star[]; }
interface Profile    { uiLang: Lang; writingGrade: Grade; dailyMinutes: number; mode: 'calm' | 'normal' | 'turbo';
                       startDate: string; targetDate: string; targets: { kanjiRead: number; kanjiWrite: number; words: number };
                       asrEngine: 'webspeech' | 'cloud' | 'vosk'; }
```

### 6.4 Rendimiento

- **Primera carga** < 5 MB (sin diccionario).
- **Motor japonés:** se carga en diferido. En modo ligero solo kuromoji para normalizar transcripciones; JMdict únicamente al abrir el diccionario. Según su README, el analizador completo de Kantoro ocupa 200–270 MB de memoria **[VERIFICAR en el spike]**.
- **Modelo Vosk** (~50 MB): solo si eliges el motor local.
- **Respuesta del trazo** < 50 ms. **Inicio de un ejercicio** < 300 ms.

---

## 7. Datos, licencias y contenido

### 7.1 Fuentes de datos

| Fuente | Uso | Licencia | Obligación |
|---|---|---|---|
| **KanjiVG** | Trazos (líneas centrales en caja de 109×109, en orden), componentes (`kvg:element`), radical, componente fonético (`kvg:phon`) | CC BY-SA 3.0 | Atribución; los JSON derivados se publican como CC BY-SA |
| **KANJIDIC2** (EDRDG) | Significados EN/ES, lecturas, curso, frecuencia | CC BY-SA 4.0 | Atribución, share-alike |
| **JMdict** (EDRDG) | Glosas EN; ES donde existan (cobertura parcial) | CC BY-SA 4.0 | Ídem |
| **Tatoeba** | Frases de ejemplo JA ↔ ES/EN | CC BY 2.0 FR (parte CC0) | Atribución. **El audio tiene licencias por colaborador: no usarlo sin comprobarlas** |
| Lista 学年別漢字配当表 (MEXT, 2020) | Kanji por curso (80/160/200/202/193/191) | Lista pública | — |
| kuromoji.js + IPADIC | Análisis morfológico (vía Kantoro) | Apache 2.0 + NAIST | Ya atribuido en Kantoro |
| Vosk + vosk-model-small-ja-0.22 | Voz → texto local | Apache 2.0 | Ídem |
| ts-fsrs · WanaKana · Dexie · Preact | Librerías | MIT · MIT · Apache 2.0 · MIT | Aviso de licencias |
| Hanzi Writer | Solo como referencia de umbrales del matcher | MIT | — |

Habrá una pantalla de **Créditos** con todas las atribuciones.

### 7.2 Pipeline de datos

1. `build-kana.ts`: los kana, sus kanji de origen y los trazos KanjiVG → `public/data/kana.json`.
2. `build-kanji.ts`: cruza KanjiVG y KANJIDIC2 con la lista de cursos 1–6 y `content/kanji-overrides.yaml` → `public/data/kanji/grade-N.json`.
3. `build-strokes.ts`: muestrea 32 puntos equidistantes por trazo (con `svg-path-properties`, en Node) y calcula inicio, fin, vector de dirección y longitud. Sale un JSON listo para el matcher, sin DOM en tiempo de ejecución.
4. `build-phonetic-families.ts`: agrupa por `kvg:phon` y aplica las familias curadas de `phonetic-families.yaml` (la fuente curada manda).
5. `order-kanji.ts`: dentro de cada curso hace un orden topológico por componentes, desempata por frecuencia en los temas y agrupa las familias.
6. `gen-audio.ts`: genera el audio de cada frase y palabra (voz femenina y masculina, velocidad normal y lenta) y lo guarda con nombre por hash, así que solo regenera lo que cambia. Proveedor a elegir en el spike: **Google Cloud TTS** (el proyecto de Google Cloud de Kantoro ya existe) o **VOICEVOX** (gratuito, exige un crédito "VOICEVOX:nombre de voz") **[VERIFICAR términos, coste y calidad]**.
7. `validate-content.ts` (falla el build si algo no cuadra):
   - Valida todo con el schema zod.
   - La lectura de cada frase japonesa, calculada con el motor de Kantoro, coincide con el `kana` declarado; si hay ambigüedad, se exige un override explícito.
   - Ningún kanji supera el nivel declarado del ítem sin estar marcado para furigana.
   - Existen los audios, hay glosa ES y EN, no hay ids duplicados y las escenas no tienen turnos huérfanos.
   - Cada palabra de un ★ aparece en al menos 2 ejercicios.

### 7.3 Creación de contenido con Claude Code

**Volumen orientativo:** 18 temas × 4 ★ × (~25 palabras + ~12 frases + 1–2 escenas) ≈ 1.800 palabras, 860 frases y unas 100 escenas. Para los 6 meses bastan los ★1–★3 de todos los temas y el ★4 de T5, T7, T8, T9, T13 y T16.

Flujo para cada ★ de un tema:

1. Claude Code redacta `starN.yaml` siguiendo `docs/content-guide.md`:
   - Japonés natural, nunca traducción literal.
   - Registro cortés con el personal y llano solo en las escenas con amigos (★3–★4).
   - Vocabulario frecuente, no raro.
   - Frases cortas en ★1–★2.
   - Variantes aceptadas generosas (ください / お願いします).
2. Se ejecutan `npm run validate:content` y `gen-audio`.
3. El contenido queda como `review: pending`.
4. Por lotes, un tutor nativo revisa los ★1–★2 de todos los temas (unas 4–6 h de tutor en total, recomendado) y marca `review: native-ok`.
5. Mientras tanto se usa `review: pending` igualmente, porque el validador ya detecta errores de lectura.

Las palabras minadas en cKantoro entran como `WordItem` con `source: 'kantoro-mined'`. No se mezclan con la progresión de los temas: van a una cola propia de repaso.

---

## 8. Evaluación del speaking

Se reutiliza el sistema de transcripción de Kantoro: **Web Speech API** (`ja-JP`), **Google Cloud Speech-to-Text** con clave propia, y **Vosk** en WebAssembly con el modelo japonés pequeño y la captura de micrófono a 16 kHz (`mic-worklet.js`).

### 8.1 Pipeline

```
micrófono ─┬─► MediaRecorder (tu grabación, para escucharla en A/B)
           └─► motor ASR elegido ─► N mejores transcripciones
                                      │
                    normalizar a hiragana (motor Kantoro)
                                      │
           alinear en moras con cada respuesta aceptada ─► mejor puntuación
                                      │
                     veredicto + diff coloreado + consejo
```

1. **Reconocer.**
   - En ejercicios se usa el modo de una sola frase. Kantoro ya detectó que Chrome para Android repite resultados en modo continuo.
   - Web Speech con `maxAlternatives = 5` **[VERIFICAR en Chrome Android]**.
   - Cloud STT con `maxAlternatives`. **Sin pistas de frase en los ejercicios de pronunciación**, porque sesgarían el resultado hacia la respuesta correcta.
   - Vosk con **gramática cerrada** (respuesta esperada + distractores de pares mínimos + `[unk]`) para S6 y modo offline **[VERIFICAR que vosk-browser y el modelo small-ja admiten gramática; la web de Vosk dice que la mayoría de modelos pequeños permiten vocabulario dinámico]**.
2. **Normalizar a hiragana:**
   - NFKC, quitar puntuación y espacios (Kantoro ya quita los espacios que mete Vosk), katakana → hiragana.
   - Kanji → kana con el analizador de Kantoro. Números con su lectura con contador: 3人 → さんにん.
   - Partículas は/へ/を → わ/え/お.
   - Clases de equivalencia de vocal larga (おう≈おお, えい≈ええ). **Se desactivan en los ejercicios de vocal larga.**
3. **Segmentar en moras:** きゃ = 1 mora; っ, ん y ー = 1 mora cada una.
4. **Comparar:** distancia de Levenshtein entre moras contra cada respuesta aceptada.
   - `score = 1 − dist / len(objetivo)`.
   - Se toma el mejor valor entre N transcripciones × M respuestas aceptadas.
   - Para respuestas libres (S4, S5): aprobado si están **todas las palabras clave** y la frase es gramatical según una lista de patrones aceptados.
5. **Veredicto:**

| Escalón | Correcto | Casi (reintentar) | Incorrecto |
|---|---|---|---|
| ★1–★2 | ≥ 0,85 | 0,60–0,85 | < 0,60 |
| ★3–★4 | ≥ 0,90 | 0,65–0,90 | < 0,65 |

Máximo 3 intentos. La nota FSRS sale del número de intentos ([§10.1](#101-fsrs)).

6. **Feedback:**
   - Diff por moras: verde (bien), rojo (sustituida) y gris (omitida).
   - Botón A/B: voz nativa ↔ tu grabación.
   - Consejo según el patrón de error, por ejemplo: "te has comido la っ", "vocal larga corta", "ず → す".

### 8.2 Límites (hay que conocerlos)

- El modelo de lenguaje del ASR "corrige" pronunciaciones imperfectas, así que **aprobar no significa pronunciar perfectamente**.
- No evalúa el acento tonal ni la entonación.
- **Mitigaciones:**
  - Pares mínimos con conjunto cerrado.
  - Shadowing con escucha A/B.
  - Sesiones semanales con nativos.
  - Más adelante, opcional: análisis de F0 para comparar contornos de entonación.

### 8.3 Calibración y tests

- **Conjunto dorado:** 50 grabaciones tuyas (aciertos y errores deliberados) + 20 muestras TTS por motor. De ahí salen los umbrales.
- **En CI** se testea con **transcripciones grabadas** (texto), nunca con ASR en vivo. Normalización y alineación tienen tests unitarios exhaustivos: números, partículas, vocales largas, katakana, kanji ambiguos.

---

## 9. Motor de trazos

### 9.1 Datos

KanjiVG da un SVG por carácter con los trazos **en orden** como trayectorias de línea central, en una caja de 109×109, y la estructura en componentes. El script de build preprocesa cada trazo (32 puntos, inicio, fin, dirección y longitud). **[VERIFICAR que KanjiVG cubre los kana; si no, usar AnimCJK para los kana y anotarlo]**.

### 9.2 Captura

- Pointer Events (dedo, lápiz o ratón) sobre un canvas con `touch-action: none`.
- Se usan los eventos coalescidos para no perder puntos.
- Las coordenadas se normalizan a la caja de 109.
- Cuadrícula 田 de fondo, como en los cuadernos japoneses.

### 9.3 Algoritmo de correspondencia

Para el trazo del usuario `u` y el trazo esperado `t_i`:

1. Remuestrear `u` a 32 puntos.
2. Calcular:
   - `d_ini` y `d_fin`: distancia a los extremos de `t_i`.
   - `forma`: distancia media tras alinear, o distancia de Fréchet discreta.
   - `dir`: coseno entre los vectores globales y entre segmentos.
   - `lon`: razón de longitudes.
3. **Aceptar** si todo está dentro de los umbrales de la etapa:
   - En なぞり se tolera más la forma, pero el orden y la dirección son estrictos en todas las etapas.
   - Los umbrales se escalan por el tamaño del carácter.
4. Si no corresponde a `t_i`:
   - Corresponde a `t_j` con j > i → **"orden de trazo incorrecto"**.
   - Corresponde a `t_i` invertido → **"dirección incorrecta"**.
   - En otro caso → "trazo incorrecto".
5. Respuesta visual:
   - Al acertar, el trazo se "ajusta" a la plantilla para que quede limpio.
   - Al fallar, parpadea el trazo esperado con una flecha.
   - Tras 3 fallos se anima ese trazo.
6. **Nota del carácter** = trazos correctos al primer intento / total. Se convierte en nota FSRS de la faceta *write*.

とめ・はね・はらい no se evalúan automáticamente en v1: se enseñan en la animación y en la ficha. Más adelante se podría usar el perfil de velocidad al final del trazo.

### 9.4 Tests

- **Sintéticos:** plantillas con ruido gaussiano, escalado y traslación deben aceptarse en ≥ 95 % de los casos. Trazos invertidos y permutados deben rechazarse en ≥ 95 %.
- **Reales:** un conjunto grabado a mano (kana completos + 50 kanji) con aciertos y errores típicos.
- **Rendimiento:** < 50 ms por trazo en un móvil de gama media.

---

## 10. Algoritmos: repaso, ritmo, colocación y exámenes

### 10.1 FSRS

- **Configuración:** `request_retention = 0.90`, `maximum_interval = 365`, `enable_fuzz = true`, pasos de aprendizaje de 1 min y 10 min.
- **Calificación implícita:**

| Resultado del ejercicio | Nota FSRS |
|---|---|
| Fallo, o aprobado tras 3 intentos | Again |
| Correcto con pista, tras reintento o lento (> p75 de tiempo del tipo de ejercicio) | Hard |
| Correcto normal | Good |
| Correcto muy rápido, 3 veces seguidas, solo en facetas de reconocimiento | Easy |

### 10.2 Ritmo adaptativo de ítems nuevos

```
ritmoNecesario = (objetivoRestante) / (díasRestantes × díasDeEstudioPorSemana/7)
fRetención     = acierto en repasos 7d < 0,80 → 0,5 | 0,80–0,87 → 0,8 | 0,87–0,93 → 1,0 | > 0,93 → 1,2
fCarga         = min(1, presupuestoRepasos / repasosPrevistosMañana)   (mínimo 0,3)
fModo          = calma 0,6 | normal 1,0 | turbo 1,4
nuevosHoy      = clamp(round(ritmoNecesario × fRetención × fCarga × fModo), 0, 15)
```

- `presupuestoRepasos` = minutos para repasos / segundos medios por repaso.
- La app lo explica en una línea: "Hoy: 4 kanji nuevos · ritmo necesario 2,6/día · vas 12 kanji por delante".
- Se simula con `scripts/simulate-learner.ts` (aprendiz rápido, medio y lento durante 180 días). Los tests exigen que ninguno acabe con más de 200 repasos diarios y que el medio cumpla el objetivo.

### 10.3 Colocación adaptativa

- **Banco de ítems:** cada ítem tiene una dificultad `b`, inicializada por escalón (★1 = −1,5 · ★2 = −0,5 · ★3 = 0,5 · ★4 = 1,5) y refinada con los intentos reales mediante una actualización tipo Elo.
- **Habilidad** θ₀ = 0. Tras cada respuesta `y ∈ {0,1}`:
  - p = 1/(1+e^−(θ−b))
  - θ ← θ + K·(y − p), con K bajando de 0,6 a 0,2.
- **Siguiente ítem:** el de `b` más cercano a θ, rotando destrezas.
- **Parada:** a los 20 ítems, o si la variación de θ en los últimos 5 es < 0,15.
- **θ → escalón:** < −1 → ★1 · −1…0 → ★2 · 0…1 → ★3 · > 1 → ★4.
- **Escritura:** leer 20 kana al azar y luego 10 kanji muestreados por curso. Se para en el primer curso con < 70 %. Los aciertos se siembran en el SRS con estabilidad inicial.

### 10.4 Exámenes

- Se componen por **muestreo estratificado**: por destreza según [§5.5](#55-exámenes), por ítem con prioridad a los de menor retención y sin repetir ítems de la última semana.
- **Speaking:** al menos 1 escena completa.
- Las reglas de aprobado y reintento están en [§5.5](#55-exámenes).

### 10.5 Generador del plan del día

1. Repasos vencidos, priorizando la menor retención estimada y con tope según el presupuesto. Si hay atasco, solo se hacen repasos y 0 nuevos.
2. Escritura nueva según `nuevosHoy`.
3. La siguiente lección del tema activo (máximo 2 temas activos).
4. 1 escena de rol.
5. Intercalado del 20–30 % de ítems de temas superados.
6. Mini-quiz de un tema dormido si hace > 14 días que no se toca.
7. El tiempo estimado se ajusta a `dailyMinutes`, recortando de abajo arriba.

---

## 11. Fases de desarrollo

Calendario alineado con el aprendizaje: **la Fase 3 deja el MVP en uso al final de la semana 3–4**. Mientras tanto, el mes 1 del plan (kana) se puede empezar con la Fase 2.

### 11.0 Estado de implementación

> Se actualiza al cerrar cada sesión. ✅ hecho · 🟡 parcial · ⬜ pendiente. Detalle y motivos en `docs/decisions.md`.

| Fase | Estado | Qué hay | Qué falta |
|---|---|---|---|
| **F0** Spikes y cimientos | 🟡 | Vite 8 + TS estricto + Preact 11 + Signals, PWA (`vite-plugin-pwa`), ESLint + Prettier, Vitest, Playwright; CI (`ci.yml`) y despliegue a Pages (`deploy.yml`); `sync-engine.ts`; spikes 1 (KanjiVG), 2 (motor en worker) y 6 (IndexedDB compartida) resueltos | Spikes 3 (Web Speech en Chrome Android), 4 (Vosk con gramática) y 5 (TTS) necesitan un móvil real o claves: documentados como pendientes. Instalar en Android desde Pages (requiere activar Pages) |
| **F1** Datos y SRS | ✅ | Pipeline: 46 + 46 kana y 440 kanji de 1º–3º + 20 de supervivencia, con trazos (32 puntos), componentes, familias fonéticas y orden topológico; schemas zod y validador; Dexie + copia JSON; FSRS con facetas y calificación implícita; sesión de repaso | — |
| **F2** Fude v1 | ✅ (v0.3: aprendizaje por grupos; v0.6: origen redactado de los 440 kanji de 1º–3º) | Motor de trazos (orden, dirección, forma) con tests sintéticos ≥ 95 %; etapas a–f con aceleración y retroceso; 運筆; ruta Kana por grupos con kanji de origen y mnemotecnias; ficha de kanji (componentes, familia, palabras, mnemotecnia propia); 空書き; examen de kana que apaga el rōmaji | Microlecciones de ortografía (dakuten, yōon, っ) como ejercicios propios; tests con trazos reales grabados a mano |
| **F3** Dōjō v1 + MVP | ✅ (v0.2: unidades cortas; v0.7: tres modos; v0.8: revisar pasos y audio) | Ejercicios R1, R2, W1, W2, W3, W5, L1, L2, L5, S1, S2 (+ KR, KM, TRACE para repaso); reproductor de lecciones con intercalado; furigana dinámica; speaking con Web Speech, normalización con el motor de Kantoro, moras, diff y consejos; contenido T1, T2, T3, T13 ★1; plan del día v0; Dōjō con tres modos (KG-09): reto personal con veredicto de plazo, exámenes oficiales y lecciones a medida generadas con IA (función de Supabase, 5 al día, validadas y convertidas en unidades normales, `docs/ai-setup.md`); letra escolar 教科書体 en Fude (KG-07); revisar pasos ya respondidos en solo lectura (KG-10); motor de voz robusto en Android con aviso y guía en Ajustes, y rōmaji en las lecciones con IA (KG-11/12) | Audio pregenerado (de momento `speechSynthesis`); conjunto dorado con grabaciones reales |
| **F4** Plan, ritmo, progreso | 🟡 | Generador del plan, ritmo adaptativo (con `simulate-learner` en verde), semáforo semanal, sellos de estación, racha con protector, modos calma/turbo, previsión de repasos | Informe semanal exportable; mini-quiz de temas dormidos |
| **F5** Exámenes | 🟡 (v0.7: exámenes por sección y JLPT N5) | Núcleo de colocación (Elo + EAP, ≥ 80 % de acierto simulado), reglas de aprobado y cooldown; exámenes por sección (hiragana, katakana, kanji de 1.º–3.º) bloqueados hasta completar sus grupos (KG-08); modo «Exámenes oficiales»: prueba de nivel, ruta N5 y simulacro N5 con formato, tiempos y puntuación del JLPT (KG-09, `docs/official-exams.md`) | Ascenso de ★ y repaso semanal; rutas y simulacros N4–N1 |
| **F6** Escenas y speaking avanzado | ⬜ | Interfaz `AsrEngine` lista para Cloud STT y Vosk; grabación A/B en escritorio | Motor de escenas, S3–S6, L3–L4, adaptadores Cloud/Vosk |
| **F7** Contenido completo | 🟡 | Metadatos de los 18 temas (estaciones de la ruta) | ★1–★3 de T4–T18 |
| **F8–F10** | ⬜ | — | — |

### F0 · Spikes y cimientos (2–3 días)

**Tareas**
- Repo con Vite + TS estricto + Preact, PWA (`vite-plugin-pwa`), ESLint + Prettier, Vitest y Playwright.
- CI en GitHub Actions: lint, typecheck, test y build. Despliegue en GitHub Pages.
- `sync-engine.ts`, que copia el motor de Kantoro a `vendor/`.
- **Spikes** (cada uno con su conclusión en `docs/decisions.md`):
  1. KanjiVG: parseo, cobertura de kana, `kvg:phon`.
  2. Motor de Kantoro en un worker dentro del build de Vite: memoria con y sin JMdict, tiempo de normalización por frase.
  3. Web Speech: `maxAlternatives` y modo de una frase en Chrome Android.
  4. Vosk con gramática cerrada y el modelo small-ja.
  5. TTS: calidad y coste de Google Cloud TTS frente a VOICEVOX con 20 frases.
  6. Compartir IndexedDB con Kantoro (mismo origen).

**Aceptación**
- La app vacía se instala en Android desde GitHub Pages.
- Los 6 spikes están documentados con su decisión.
- La CI está en verde.

### F1 · Datos y SRS (3–4 días)

**Tareas**
- Pipeline de kana y kanji 1º–3º + kanji de supervivencia + trazos.
- Schemas zod y validador.
- Dexie con tablas, migraciones y backup.
- Envoltorio de ts-fsrs con facetas y calificación implícita.
- Sesión de repaso básica.

**Aceptación**
- JSON validados: 46 + 46 kana y 440 kanji con trazos y componentes.
- Un test simula 100 días de repasos y da intervalos razonables.
- Exportar → borrar → importar deja el estado idéntico.

### F2 · Fude v1: trazos (5–7 días)

**Tareas**
- Motor de trazos con tests.
- Etapas a–f y modo 空書き.
- Ruta Kana completa: 運筆, grupos, kanji de origen, mnemotecnias, audio, ortografía de 1º, katakana emparejado.
- Ficha de kanji y ruta de 1º.
- Examen de kana.

**Aceptación**
- Se cumplen los umbrales de [§9.4](#94-tests).
- La ruta Kana se completa entera en el móvil.
- El feedback de trazo llega en < 50 ms.
- Al superar el examen de kana se desactiva el rōmaji.

### F3 · Dōjō v1: motor de ejercicios + MVP (5–7 días)

**Tareas**
- Motor de ejercicios: R1, R2, W1, W2, W3, W5, L1, L2, L5, S1, S2.
- Reproductor de lecciones y furigana dinámica.
- Evaluación de speaking v1 con Web Speech: normalización, moras y diff.
- Contenido T1, T2, T3 y T13 ★1 con audio.
- Plan del día v0 (repasos + nuevos + lección).

**Aceptación**
- Cada tipo de ejercicio tiene tests unitarios y e2e.
- El conjunto dorado de speaking (transcripciones) pasa.
- Una lección completa dura ≤ 25 min.
- **Luis la usa a diario desde aquí.**

### F4 · Plan del día, ritmo y progreso (3–4 días)

**Tareas**
- Generador del plan ([§10.5](#105-generador-del-plan-del-día)) y ritmo adaptativo ([§10.2](#102-ritmo-adaptativo-de-ítems-nuevos)).
- Informe semanal con semáforo.
- Mapa de la ruta, sellos, racha y modos calma/turbo.

**Aceptación**
- `simulate-learner` cumple los criterios de [§10.2](#102-ritmo-adaptativo-de-ítems-nuevos).
- El informe semanal coincide con los datos de una semana de prueba.

### F5 · Exámenes (4–5 días)

**Tareas**
- Colocación inicial y por tema.
- Exámenes de ascenso, de 級 y repaso semanal.
- Diagnósticos.

**Aceptación**
- Simulando aprendices de habilidad conocida, la colocación acierta el escalón en ≥ 80 % de los casos.
- El cooldown y los ítems fallados al SRS funcionan.

### F6 · Escenas de rol y speaking avanzado (5–7 días)

**Tareas**
- Motor de escenas ramificadas en YAML.
- Ejercicios S3–S6 y L3–L4.
- Adaptadores de Cloud STT y Vosk (gramática cerrada si el spike lo permitió).
- Escucha A/B y consejos por patrón de error y lengua materna.

**Aceptación**
- 3 escenas completas superables por voz en los 3 motores.
- Los pares mínimos distinguen correctamente en el conjunto dorado.

### F7 · Contenido completo (continuo, semanas 4–20)

**Tareas**
- T4–T18, ★1–★3 (y ★4 de los temas clave), siguiendo el calendario de [§3.2](#32-hoja-de-ruta-mensual).
- Mantener siempre el contenido 2 semanas por delante de tu progreso.
- Lotes de revisión nativa.
- Simulacros N5 y N4 y Viaje virtual.

**Aceptación por lote**
- Validador en verde, audio generado y escena jugada de principio a fin.

### F8 · Integración con cKantoro y modo audio (3 días)

**Tareas**
- Importar las palabras minadas (IndexedDB compartida o JSON) y poder minar desde KimiGo.
- Modo audio: lista de reproducción de frases repasables con la pantalla apagada (Media Session API).

### F9 · Opcional: conversación libre con IA

- Rol libre con un LLM (Claude API con tu clave), restringido al vocabulario y la gramática de tu nivel. Se evalúa sobre la transcripción y con control de coste.
- Solo cuando F6 sea estable. No es necesario para el objetivo de 6 meses.

### F10 · Pulido

- Accesibilidad (contraste, tamaños, sin depender solo del color).
- Interfaz EN completa.
- Rendimiento y pruebas en un Android real.

---

## 12. Calidad y métricas

### Definition of Done (cada fase)

- `npm run typecheck`, `lint`, `test`, `test:e2e`, `validate:content` y `build` en verde.
- Cobertura ≥ 80 % en `src/core/` (srs, pace, placement, exams, planner, stroke, speech-eval).
- Funciona offline tras la primera carga, salvo Cloud STT.
- Probado en Chrome Android real (o, como mínimo, en el emulador de viewport con Playwright más una prueba manual anotada).
- `docs/decisions.md` actualizado si hubo decisiones.

### Métricas de aprendizaje (panel local)

- Retención por faceta.
- Kanji y palabras frente al objetivo.
- Minutos al día.
- Escenas superadas a la primera.
- Evolución de la precisión de speaking.
- Sanguijuelas.
- Previsión de repasos a 7 días.

### Ritual semanal

El domingo: informe → ajuste → nota en [§17](#17-registro-de-decisiones) si cambia el plan.

---

## 13. Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Desarrollar se come el tiempo de estudio | MVP en ≤ 4 semanas, contenido justo a tiempo y congelar funciones nuevas tras F6. Las horas de desarrollo **no cuentan** como estudio |
| El ASR es indulgente con la mala pronunciación | Pares mínimos con conjunto cerrado, escucha A/B y nativos semanales ([§8.2](#82-límites-hay-que-conocerlos)) |
| Errores en el contenido japonés | Validador de lecturas con el motor de Kantoro, guía de estilo y revisión nativa por lotes |
| Agotamiento o sobrecarga de repasos | Ritmo adaptativo, tope de nuevos, modo calma, protector de racha y cero castigos |
| Particularidades de Web Speech en Android (repeticiones, pitidos) | Modo de una frase en los ejercicios; Vosk como alternativa local |
| El navegador borra IndexedDB | `storage.persist()`, backup semanal recordado y exportación JSON |
| Licencias share-alike | Créditos visibles; datos derivados como CC BY-SA. El código puede tener otra licencia |
| Audio TTS poco natural | Spike de calidad en F0; las frases clave de las escenas se pueden regrabar con un nativo |
| El objetivo de 6 meses se queda corto | Medición semanal: si hay 🔴 dos semanas seguidas, se reduce el alcance (menos ★4, menos kanji de 3º) antes que la calidad |

---

## 14. CLAUDE.md inicial

```markdown
# KimiGo — instrucciones para Claude Code

Lee docs/PLAN.md antes de cualquier tarea. Trabaja solo en la fase indicada (§11) y no avances sin que se cumplan sus criterios de aceptación.

## Comandos
- npm run dev | build | typecheck | lint | test | test:e2e
- npm run validate:content   (obligatorio tras tocar content/ o scripts/)
- npm run data:build         (regenera public/data desde data-src y content)
- npm run audio:gen          (genera solo los audios que faltan o han cambiado)
- npm run engine:sync        (copia el motor de Kantoro a vendor/)

## Reglas
- TypeScript estricto: sin `any` ni `@ts-ignore` salvo justificación en un comentario.
- La lógica de aprendizaje (srs, pace, placement, exams, planner, stroke, speech-eval) vive en src/core como funciones puras con tests. La UI no contiene lógica de evaluación.
- No escribas texto japonés ni de interfaz en los componentes: el japonés va en content/ y la interfaz en src/i18n/{es,en}.json.
- No edites public/vendor/kantoro-engine; los cambios del motor se hacen en Kantoro y se sincronizan (npm run engine:sync).
- Contenido japonés: natural, cortés con el personal y llano solo en escenas con amigos (★3+). Cada frase lleva kana, glosa ES y EN, y variantes aceptadas. Marca review: pending.
- Los ítems nuevos no pueden usar kanji por encima de su nivel sin furigana (lo comprueba el validador).
- Tests de speaking: con transcripciones grabadas, nunca con ASR en vivo.
- Las decisiones técnicas y los resultados de spikes van a docs/decisions.md.
- Commits en español, pequeños y descriptivos. Sube VERSION y la caché del service worker al publicar.
- Ante una duda de producto o pedagogía que el plan no resuelva: propón 2 opciones con pros y contras y pregunta antes de construir.
```

---

## 15. Prompts de arranque por fase

**Sesión de fase (plantilla):**

> Lee CLAUDE.md y docs/PLAN.md. Vamos con la **Fase N** (§11). Haz primero un plan breve de tareas, después impleméntalas con tests y termina comprobando uno a uno los criterios de aceptación de la fase y la Definition of Done (§12). Si algo marcado [VERIFICAR] falla, para, documenta en docs/decisions.md y propón alternativas.

**Contenido de un tema:**

> Lee docs/content-guide.md y §4.2/§4.4 del plan. Redacta content/themes/T08-restaurante/star2.yaml: 25 palabras, 12 frases con variantes aceptadas, 1 escena ramificada de 6 turnos (camarero de izakaya), patrones gramaticales de ★2 y kanji solo hasta 1年 (el resto con furigana). Después ejecuta validate:content y audio:gen, y corrige hasta que quede en verde.

**Revisión semanal (para Luis):**

> Aquí está el informe semanal exportado de KimiGo [pegar JSON]. Compáralo con §3.2 y §3.4. ¿Voy en ritmo? Propón un ajuste concreto para la próxima semana y anótalo en §17.

---

## 16. Fuentes

**Pedagogía y estimaciones**
- Dunlosky, Rawson, Marsh, Nathan y Willingham (2013). *Improving Students' Learning With Effective Learning Techniques.* Psychological Science in the Public Interest. https://scholars.duke.edu/publication/954654
- Horas FSI, categoría IV: https://hourstolearnalanguage.pages.dev/hours/japanese/
- Horas estimadas por nivel JLPT y equivalencias con el MCER: https://en.wikipedia.org/wiki/JLPT
- Compuestos fono-semánticos y fiabilidad del componente fonético: https://mojimori.app/blog/six-types-of-kanji-rikusho-classification
- Settles y Meeder (2016). *A Trainable Spaced Repetition Model for Language Learning* (Duolingo, ACL): https://aclanthology.org/P16-1174

**Currículo japonés**
- 学年別漢字配当表 (2020), cifras por curso: https://eleschool-compass.com/contents/kanji/kanji-index.php · lista: https://ja.wiktionary.org/wiki/付録:教育漢字の一覧
- Contenidos de 1º de lengua japonesa (MEXT): https://www.mext.go.jp/a_menu/shotou/cs/1319951.htm
- Kanken: 10級 = 1º de primaria (80 kanji): https://www.kanken.or.jp/kanken/outline/data/outline_degree_national_list.pdf
- Japan Foundation, Marugoto y JF Standard (temas y can-do A1–B1): https://marugoto.jpf.go.jp/en/teacher/feature/

**Viaje y keigo de servicio**
- Frases de konbini y servicio: https://gogonihon.com/en/blog/japanese-for-the-convenience-store/
- Frases de restaurante: https://tokyotreat.com/blog/essential-japanese-restaurant-phrases-every-diner-should-know
- Keigo habitual en tiendas: https://www.italki.com/ar/article/135/commonly-heard-honorific-expressions-in-japanese

**Datos y librerías**
- KanjiVG (CC BY-SA 3.0): https://kanjivg.tagaini.net/ · formato: https://kanjivg.tagaini.net/svg-format.html
- JMdict/KANJIDIC2 (EDRDG): https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project
- Tatoeba (CC BY 2.0 FR): https://tatoeba.org/en/downloads
- ts-fsrs: https://github.com/open-spaced-repetition/ts-fsrs
- Hanzi Writer (referencia del matcher): https://github.com/chanind/hanzi-writer · datos JP: https://github.com/chanind/hanzi-writer-data-jp
- Modelos Vosk (vocabulario dinámico en modelos pequeños): https://alphacephei.com/vosk/models
- vosk-browser: https://github.com/ccoreilly/vosk-browser
- Kantoro (motor y transcripción reutilizados): https://github.com/luismvhv/Kantoro

---

## 17. Registro de decisiones

| Fecha | Decisión | Motivo | Fase |
|---|---|---|---|
| 2026-12-02 | Plan v1.0 | — | — |
| 2026-12-02 | La app se llama **KimiGo** (君語) y vive en `luismvhv/KimiGo`; identidad Japandi + Edo con acento «yema» | Resumen de branding (docs/branding.md) | — |
| 2026-12-02 | El motor de Kantoro se copia a `public/vendor/kantoro-engine/` (no a `vendor/`) | El worker lo carga en tiempo de ejecución, así que tiene que servirse como estático | F0 |
| 2026-12-02 | Kana y kanji salen de KanjiVG (cubre los kana) y de KANJIDIC2 vía Kantoro; se descarta AnimCJK | Spike 1 | F0 |
| 2026-12-02 | El `ja` del contenido marca los kanji como `{base\|lectura}`; el validador comprueba marcas, kana y lectura de kuromoji (con `readingOverride` justificado) | Furigana dinámica sin ambigüedad y validación sin depender del analizador | F1 |
| 2026-12-02 | TTS v1 = `speechSynthesis` ja-JP; el audio pregenerado espera al spike 5 | Sin clave de Google Cloud ni VOICEVOX en el entorno | F3 |
| 2026-12-02 | Colocación con constante de escala D = 1,7 y estimación final EAP | Con la fórmula literal (D = 1) la simulación daba 76 % de acierto de escalón (< 80 %) | F5 |
| 2026-12-02 | v0.2 (feedback de Luis): cada lección se divide en una ruta de **unidades de ≤ 10 preguntas** por tipo (語 vocabulario · 聴 listening · 読 frases · 話 speaking); se supera con < 3 fallos de 10 y se desbloquean en orden. 1 pista por pregunta, explicación de cada error, rōmaji opcional en Dōjō, grafías necesarias enlazadas con Fude y pantalla de vocabulario con ficha de Kantoro | 34 preguntas por lección era demasiado para sesiones cortas; ver el avance y saber por qué fallas motiva más | F3 |
| 2026-12-02 | v0.3 (feedback de Luis): Fude se aprende **por grupos** (filas del 五十音 con 濁音, 半濁音 y 小さい字; kanji de 1º por temas y de 2º–3º por radical). Cada grafo: **Conoce** (origen, significado, usos) → **Traza** (ver, calcar trazo a trazo, dibujarlo entero sin guía con % de parecido ≥ 75 %). Al final, **Practica** con palabras: falta el grafo (elegir y dibujar), leer, decir en voz alta y reconocer al oído. 空書き también se corrige con % | El kanji es el núcleo de la app: hace falta un proceso de aprendizaje, no solo trazar | F2 |
| 2026-12-02 | v0.4: cuenta opcional con Google y progreso en la nube con Supabase | Guardar el progreso y usar la app en varios dispositivos | — |
| 2026-12-02 | Los nuevos se planifican para acabar 14 días antes del objetivo | Con el margen, el aprendiz medio y el lento llegan a 440; sin él, el medio se quedaba en 437 | F4 |
| | | | |
