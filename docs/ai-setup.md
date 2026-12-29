# Activar las lecciones a medida con IA (KG-09, modo 3)

La función `lesson-ai` ya está desplegada en el proyecto de Supabase `kimigo` y la base de datos tiene la tabla `ai_usage` (cupo diario). Falta un paso que solo puede hacer el propietario: **guardar la clave de la API de Claude como secreto de la función**. La clave nunca va en la app, en el repositorio ni en el chat.

## 1. Conseguir una clave de la API de Claude

1. Entra en la consola de Claude (platform.claude.com) con tu cuenta.
2. *API keys* → *Create key*. Ponle un nombre como `kimigo-lesson-ai`.
3. Copia la clave (empieza por `sk-ant-`). Solo se muestra una vez.
4. Recomendado: en *Limits* pon un límite de gasto mensual.

## 2. Guardarla en Supabase

1. Supabase → proyecto **kimigo** → *Edge Functions* → *Secrets* (o *Project Settings → Edge Functions*).
2. *Add new secret*: nombre `ANTHROPIC_API_KEY`, valor = la clave. Guardar.
3. No hace falta volver a desplegar: la función lee el secreto en cada llamada.

Variables opcionales (no secretas), en el mismo sitio:

| Variable | Valor por defecto | Para qué |
|---|---|---|
| `KIMIGO_AI_MODEL` | `claude-opus-5-6` | Cambiar de modelo (por ejemplo, uno más económico) |
| `KIMIGO_AI_EFFORT` | `medium` | `low`, `medium` o `high`: más esfuerzo = más tiempo y coste |

El modelo por defecto requiere que la organización de la consola tenga la retención de datos estándar (30 días); con retención cero, usa `KIMIGO_AI_MODEL=claude-opus-5-5`.

## 3. Probar

En la app: Dōjō → Tema a medida (IA) → inicia sesión → escribe una situación → *Crear lección*. Tarda alrededor de un minuto. Si sale «Las lecciones con IA aún no están activadas en el servidor», el secreto no está guardado o la clave no es válida. Los errores se ven en Supabase → *Edge Functions → lesson-ai → Logs*.

## Coste y límites

- 5 lecciones por usuario y día (`AI_DAILY_LIMIT` en `src/core/ai/schema.ts`; el servidor usa la misma constante). Si una generación falla, no se descuenta.
- Cada lección son unos pocos miles de tokens de salida.
- Si la petición se rechaza por política, el servidor prueba automáticamente con el modelo de respaldo (`fallbacks: "default"`).

## Desarrollo

- Código de la función: `supabase/functions/lesson-ai/` (`schema.ts` es copia exacta de `src/core/ai/schema.ts`; un test lo comprueba). Tras cambiar el esquema o el prompt, copia el archivo y vuelve a desplegar la función.
- Migración: `supabase/migrations/20261229000000_ai_usage.sql`.
