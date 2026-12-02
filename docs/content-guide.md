# Guía de estilo del contenido japonés

Para redactar `content/themes/Txx-*/starN.yaml` (PLAN §4.2, §4.4, §7.3).

## Reglas
1. **Japonés natural**, nunca traducción literal. Vocabulario frecuente, no raro.
2. **Registro:** cortés (です/ます) con el personal; forma llana solo en escenas con amigos (★3–★4).
3. **Frases cortas** en ★1–★2.
4. **Variantes aceptadas generosas:** ください / お願いします, すみません / すいません, にほん / にっぽん…
5. Cada frase lleva `kana`, glosa `es` y `en`, y `review: pending` en el archivo hasta la revisión nativa (`native-ok`).
6. **Kanji siempre marcados** en `ja` como `{base|lectura}`: `"{日本|にほん}は{初|はじ}めてです。"`. Las comillas YAML son obligatorias si la línea empieza por `{`.
7. Ningún kanji por encima del nivel sin furigana: al ir todos marcados, la app decide cuándo ocultarla (furigana dinámica).
8. Si el analizador lee distinto (日本 → にっぽん, 何 → なに), añade `readingOverride: "日本 → にほん"` con el motivo.

## Campos útiles para los ejercicios
| Campo | Ejercicio | Regla |
|---|---|---|
| `tiles` | W1 (construir la frase) | Concatenadas tienen que dar exactamente `kana` |
| `cloze` | W5 (completar partícula o conjugación) | `answer` es una de las `tiles` y está en `options` |
| `accepted` | S1/S2/W3 | En kana |
| `note` | presentación | Explicación breve (ES/EN) |
| `pairs` | L2 (pares mínimos) | En kana |
| `numbers: true` en una lección | L5 (precios al oído) | — |

## Flujo
1. Redactar el YAML.
2. `npm run data:build && npm run validate:content` hasta que quede en verde.
3. Jugar la lección en la app de principio a fin.
4. Lotes de revisión nativa de ★1–★2 → `review: native-ok`.

## Volumen orientativo por ★
~25 palabras, ~12 frases, 1–2 escenas (F6), 3–4 lecciones de 6–10 ítems (≤ 25 min cada una; lo comprueba `tests/unit/exercises.test.ts`).
