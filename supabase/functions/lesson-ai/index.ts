/**
 * Supabase Edge Function `lesson-ai` (KG-09, tipo 3): genera una lección a medida con Claude.
 *
 * - Solo con sesión iniciada (se valida el token del usuario).
 * - Límite de AI_DAILY_LIMIT lecciones al día por usuario (tabla ai_usage); si falla, se devuelve.
 * - La clave de Anthropic vive como secreto de la función (ANTHROPIC_API_KEY), nunca en la app.
 * - Salida estructurada con el esquema de schema.ts (copia de src/core/ai/schema.ts); la app la
 *   vuelve a validar y descarta lo que no cumpla las reglas de contenido.
 *
 * Variables opcionales (no secretas): KIMIGO_AI_MODEL y KIMIGO_AI_EFFORT.
 */
import Anthropic from 'npm:@anthropic-ai/sdk@1.25.0';
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
import {
  AI_DAILY_LIMIT,
  AI_LEVELS,
  AI_TOPIC_MAX,
  AI_TOPIC_MIN,
  LESSON_JSON_SCHEMA,
  LESSON_SYSTEM,
  lessonUserMessage,
  type AiLevel,
} from './schema.ts';

const MODEL = Deno.env.get('KIMIGO_AI_MODEL') || 'claude-opus-5-6';
const EFFORTS = ['low', 'medium', 'high'] as const;
const EFFORT = EFFORTS.find((e) => e === Deno.env.get('KIMIGO_AI_EFFORT')) ?? 'medium';
const BUDGET_MS = 140_000;
const ORIGINS = ['https://luismvhv.github.io', 'http://localhost:5173', 'http://localhost:4173'];

function cors(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') ?? '';
  return {
    'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0]!,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

const reply = (req: Request, status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) });
  if (req.method !== 'POST') return reply(req, 405, { error: 'method' });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const user = token ? (await admin.auth.getUser(token)).data.user : null;
  if (!user) return reply(req, 401, { error: 'auth' });

  let body: { topic?: unknown; level?: unknown };
  try {
    body = await req.json();
  } catch {
    return reply(req, 400, { error: 'body' });
  }
  const topic = typeof body.topic === 'string' ? body.topic.replace(/\s+/g, ' ').trim().slice(0, AI_TOPIC_MAX) : '';
  if (topic.length < AI_TOPIC_MIN) return reply(req, 400, { error: 'topic' });
  const level: AiLevel = AI_LEVELS.find((l) => l === body.level) ?? 'N5';

  const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
  if (!apiKey) return reply(req, 503, { error: 'not_configured' });

  // reserva una lección del cupo de hoy (atómico); null = cupo agotado
  const { data: used, error: quotaError } = await admin.rpc('ai_take_quota', {
    p_user: user.id,
    p_limit: AI_DAILY_LIMIT,
  });
  if (quotaError) {
    console.error('quota', quotaError.message);
    return reply(req, 500, { error: 'server' });
  }
  if (typeof used !== 'number') return reply(req, 429, { error: 'limit', limit: AI_DAILY_LIMIT });
  const refund = async () => {
    const { error } = await admin.rpc('ai_refund_quota', { p_user: user.id });
    if (error) console.error('refund', error.message);
  };

  // las funciones se cortan a los 150 s: cada intento usa lo que queda del presupuesto
  const started = Date.now();
  const left = () => BUDGET_MS - (Date.now() - started);
  const client = new Anthropic({ apiKey, maxRetries: 0 });
  try {
    // una salida que no cuadra con el esquema se descarta y se pide otra vez si queda tiempo
    for (let attempt = 0; attempt < 2 && left() > 45_000; attempt++) {
      const msg = await client.beta.messages.create(
        {
          model: MODEL,
          max_tokens: 16000,
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
          system: LESSON_SYSTEM,
          messages: [{ role: 'user', content: lessonUserMessage(topic, level) }],
          output_config: { effort: EFFORT, format: { type: 'json_schema', schema: LESSON_JSON_SCHEMA } },
        },
        { timeout: left() },
      );
      if (msg.stop_reason === 'refusal') {
        await refund();
        return reply(req, 422, { error: 'refused' });
      }
      if (msg.stop_reason === 'schema_enforcement_failed') continue;
      if (msg.stop_reason !== 'end_turn') {
        console.error('stop_reason', msg.stop_reason);
        break;
      }
      const text = msg.content.filter((b) => b.type === 'text').at(-1);
      if (!text || text.type !== 'text') break;
      try {
        const lesson: unknown = JSON.parse(text.text);
        return reply(req, 200, { lesson, level, remaining: Math.max(0, AI_DAILY_LIMIT - used) });
      } catch {
        continue;
      }
    }
    await refund();
    return reply(req, 502, { error: 'ai_failed' });
  } catch (e) {
    await refund();
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError)
      return reply(req, 503, { error: 'not_configured' });
    if (e instanceof Anthropic.RateLimitError) return reply(req, 503, { error: 'busy' });
    if (e instanceof Anthropic.APIConnectionTimeoutError) return reply(req, 504, { error: 'timeout' });
    if (e instanceof Anthropic.APIError) {
      console.error('anthropic', e.status, e.message);
      return reply(req, 502, { error: 'ai_failed' });
    }
    console.error(e);
    return reply(req, 500, { error: 'server' });
  }
});
