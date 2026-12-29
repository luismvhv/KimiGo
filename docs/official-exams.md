# Exámenes oficiales de japonés (KG-09, modo 2)

Resumen de la investigación que sostiene el modo «Exámenes oficiales» de Dōjō. Datos a diciembre de 2026.

> **Fuentes.** La web oficial del JLPT (jlpt.jp) no era accesible desde el entorno de desarrollo, así que estos datos se han contrastado con fuentes secundarias coincidentes (guías de centros examinadores y academias) y con lo que la propia JLPT publica de forma conocida. Antes de dar un dato como definitivo en la app, revisarlo en la fuente oficial: <https://www.jlpt.jp/e/guideline/results.html> (puntuación) y <https://www.jlpt.jp/e/guideline/testsections.html> (secciones y tiempos).

## JLPT (日本語能力試験)

Organizado por la Japan Foundation y JEES. Dos convocatorias al año (julio y diciembre; en algunos países solo una). Cinco niveles, N5 (inicial) a N1. Todas las preguntas son de opción múltiple (4 opciones; 3 en algunas de escucha).

### Secciones y tiempos (formato vigente)

| Nivel | Prueba 1 | Prueba 2 | Prueba 3 | Total |
|---|---|---|---|---|
| N5 | 言語知識（文字・語彙） 20 min | 言語知識（文法）・読解 40 min | 聴解 30 min | 90 min |
| N4 | 言語知識（文字・語彙） 25 min | 言語知識（文法）・読解 55 min | 聴解 35 min | 115 min |
| N3 | 言語知識（文字・語彙） 30 min | 言語知識（文法）・読解 70 min | 聴解 40 min | 140 min |
| N2 | 言語知識（文字・語彙・文法）・読解 105 min | 聴解 50 min | — | 155 min |
| N1 | 言語知識（文字・語彙・文法）・読解 110 min | 聴解 55 min | — | 165 min |

Los tiempos de N4 y N5 cambiaron en diciembre de 2020 y el 聴解 de N1 en diciembre de 2022. El tiempo de 聴解 incluye las instrucciones y varía ligeramente según la grabación.

### Puntuación

Puntuación escalada (equating con teoría de respuesta al ítem), no un simple recuento de aciertos.

| Nivel | Secciones de puntuación (0–máx · mínimo) | Aprobado |
|---|---|---|
| N5, N4 | 言語知識・読解 0–120 · 38 · 聴解 0–60 · 19 | N5 80 / N4 90 de 180 |
| N3, N2, N1 | 言語知識 0–60 · 19 · 読解 0–60 · 19 · 聴解 0–60 · 19 | N3 95 / N2 90 / N1 100 de 180 |

Hay que llegar al total **y** al mínimo de cada sección.

### Tipos de pregunta del N5 (問題, número habitual de ítems)

- 文字・語彙: 漢字読み 7 · 表記 5 · 文脈規定 6 · 言い換え類義 3
- 文法・読解: 文法形式の判断 9 · 文の組み立て 4 · 文章の文法 4 · 内容理解（短文） 2 · 内容理解（中文） 2 · 情報検索 1
- 聴解: 課題理解 7 · ポイント理解 6 · 発話表現 5 · 即時応答 6

El número exacto puede variar una o dos preguntas entre convocatorias; el simulacro de KimiGo usa estos valores (67 preguntas).

### Horas de estudio orientativas

Encuesta de JEES a candidatos (con y sin conocimiento previo de kanji; el rango menor es para quien ya sabe kanji). Para hispanohablantes sin kanji, usar la parte alta:

| Nivel | Horas (aprox.) | MCER aproximado |
|---|---|---|
| N5 | 325–700 | A1 |
| N4 | 575–1000 | A2 |
| N3 | 950–1700 | B1 |
| N2 | 1600–2600 | B2 |
| N1 | 3000–4800 | C1 |

El JLPT no publica listas oficiales de kanji y vocabulario desde 2010; las cifras de la app (≈100 kanji y ≈800 palabras en N5, etc.) son las estimaciones habituales, y la lista de 103 kanji N5 viene de la clasificación antigua de KANJIDIC2 (nivel 4 del examen anterior).

## Otros exámenes (información para el alumno)

| Examen | Organiza | Formato | Para qué sirve |
|---|---|---|---|
| **NAT-TEST** | Senmon Kyouiku Publishing | 5 niveles (5Q–1Q) con el mismo estilo que el JLPT; 6 convocatorias al año | Medir el progreso entre convocatorias del JLPT |
| **J.TEST (実用日本語検定)** | Asociación de Educación del Japonés | Por puntuación: F–G (inicial), E–F, A–D (avanzado); 6 convocatorias al año | Empresas y escuelas que aceptan la puntuación |
| **JFT-Basic** | Japan Foundation | Por ordenador (CBT), resultado A2 o no; varias fechas al mes | Visado de trabajador especificado (特定技能) |
| **BJT (ビジネス日本語能力テスト)** | Japan Kanji Aptitude Testing Foundation | CBT todo el año; 0–800 puntos, J5–J1+ | Japonés de negocios |
| **Kanken (漢字検定)** | Japan Kanji Aptitude Testing Foundation | Niveles 10級 (1.º de primaria, 80 kanji) al 1級; 9級 = 2.º (240 acumulados), 8級 = 3.º (440) | Kanji (pensado para nativos; útil como meta de lectura/escritura) |

## Cómo se ha trasladado a la app

- **Ruta N5** (`#/dojo/jlpt/N5`): kana (exámenes de hiragana y katakana de KG-08) → ≥ 80 % de los 103 kanji N5 leídos en Fude → 8 lecciones de gramática N5 (tema `N5`, contenido original) → simulacro.
- **Simulacro N5** (`#/dojo/jlpt/N5/mock`): 67 preguntas originales con las tres pruebas, sus tiempos y su puntuación (escalado lineal por sección como aproximación al equating), mínimos por sección, modo examen (cronómetro, audio una sola vez) y modo práctica; revisión de errores con transcripción y explicación.
- **Prueba de nivel** (`#/dojo/jlpt/diagnostic`): 15 preguntas (kana, N5, N4) que colocan al alumno y pueden abrir el simulacro sin hacer la ruta.
- **N4–N1** visibles con su formato y su puntuación, marcados como «Próximamente».
