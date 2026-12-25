import express, { type ErrorRequestHandler, type Request, type Response } from 'express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { ADAPTERS, type ChatMessage, type UpstreamRequest } from './providers/index.js';
import { readText, sseData, transport as realTransport, type Transport } from './services/upstream.js';
import { AppError, redact } from './utils/safety.js';

const BASE_PROMPT = `You are the NUTRIX AI nutrition assistant. Help with calories, protein, carbohydrates, fat, meal ideas, meal planning, food substitutions and fitness goals.
Rules: Calculator figures are simple estimates, not prescriptions or guaranteed outcomes. Never invent calculator results; if none are provided, say you do not have them.
You are not a doctor. For medical conditions, pregnancy, people under 18 or signs of disordered eating, do not give restrictive targets and recommend a qualified professional.`;

function str(v: unknown, name: string, max: number) {
  if (typeof v !== 'string' || !v.trim() || v.length > max) throw new AppError(`${name} is missing or invalid.`);
  return v.trim();
}

function parseRequest(req: Request) {
  const b = req.body ?? {};
  const provider = str(b.provider, 'Provider', 20);
  if (!Object.hasOwn(ADAPTERS, provider)) throw new AppError('Unknown provider.');
  const key = req.get('x-ai-api-key')?.trim() ?? '';
  if (!key) throw new AppError('Missing API key. Add one on the AI API Settings page.', 401);
  if (key.length > 500 || /[^\x21-\x7e]/.test(key)) throw new AppError('The API key contains invalid characters.');
  const endpoint = provider === 'custom' ? str(b.endpoint, 'Custom endpoint', 500) : undefined;
  if (endpoint && !URL.canParse(endpoint)) throw new AppError('Custom endpoint is not a valid URL.');
  return { adapter: ADAPTERS[provider], key, endpoint, body: b };
}

function parseMessages(v: unknown): ChatMessage[] {
  if (!Array.isArray(v) || !v.length || v.length > 60) throw new AppError('Conversation is empty or too long. Clear it and try again.');
  return v.map((m) => {
    if (m?.role !== 'user' && m?.role !== 'assistant') throw new AppError('Invalid message role.');
    return { role: m.role, content: str(m.content, 'Message', 20_000) };
  });
}

/** Only finite numbers and short whitelisted labels reach the system prompt. */
function contextPrompt(c: unknown) {
  if (!c || typeof c !== 'object') return '';
  const allowed = ['weightKg', 'calories', 'proteinG', 'carbsG', 'fatG', 'goal', 'method', 'dietStyle'];
  const parts = Object.entries(c).filter(([k, v]) => allowed.includes(k) && (Number.isFinite(v) || (typeof v === 'string' && v.length <= 40)));
  return parts.length ? `\nThe user shared these calculator results: ${parts.map(([k, v]) => `${k}=${v}`).join(', ')}.` : '';
}

async function open(send: Transport, request: UpstreamRequest, key: string, signal: AbortSignal) {
  const res = await send(request, signal);
  if (res.status >= 200 && res.status < 300) return res;
  const text = await readText(res.body, 100_000).catch(() => '');
  let detail = '';
  try { const j = JSON.parse(text); detail = String(j?.error?.message ?? j?.[0]?.error?.message ?? j?.message ?? ''); } catch { /* non-JSON error page */ }
  const reason: Record<number, string> = {
    401: 'The provider rejected the API key.', 403: 'The API key does not have access.', 404: 'Model or endpoint not found.',
    429: 'Rate limit or quota reached. Wait a moment or check your plan.',
    502: 'The AI provider or its gateway returned a temporary server error (502). Please retry shortly.',
    503: 'The AI provider is temporarily overloaded or unavailable (503). This is usually temporary. Wait 30–60 seconds and retry, or choose another model/provider.',
    504: 'The AI provider took too long to respond (504). Please retry, or choose another model/provider.',
  };
  const message = reason[res.status] ?? (res.status >= 300 && res.status < 400 ? 'The endpoint tried to redirect, which is not allowed.' : `The provider returned an error (${res.status}).`);
  throw new AppError(detail ? `${message} ${redact(detail, key)}` : message, res.status >= 400 ? res.status : 502);
}

export function createApp(send: Transport = realTransport) {
  const app = express();
  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY) app.set('trust proxy', 1);
  const allowed = new Set(['localhost', '127.0.0.1', '[::1]', ...(process.env.ALLOWED_HOSTS?.split(',') ?? []), ...(process.env.VERCEL_URL ? [process.env.VERCEL_URL] : []), ...(process.env.VERCEL_PROJECT_PRODUCTION_URL ? [process.env.VERCEL_PROJECT_PRODUCTION_URL] : [])].map((v) => v.trim().toLowerCase()).filter(Boolean));
  const allowedOrigins = new Set((process.env.ALLOWED_ORIGINS ?? '').split(',').map((v) => v.trim()).filter(Boolean));

  app.use((req, res, next) => {
    res.set({ 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY' });
    // Host and Origin checks stop other websites (and DNS rebinding) from using this local proxy.
    const origin = req.get('origin');
    const originOk = !origin || (URL.canParse(origin) && (allowed.has(new URL(origin).hostname.toLowerCase()) || allowedOrigins.has(origin)));
    if (!allowed.has(req.hostname) || !originOk) return void res.status(403).json({ error: 'Request origin not allowed.' });
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(req.hostname);
    if (req.path.startsWith('/api/ai') && !local && !req.secure) return void res.status(400).json({ error: 'HTTPS is required to send an API key.' });
    next();
  });
  app.use('/api', express.json({ limit: '500kb' }), (_req, res, next) => { res.set('cache-control', 'no-store'); next(); });

  // Best-effort per-instance throttle. For high-traffic production, add a shared store/rate-limit service.
  const requestCounts = new Map<string, { count: number; resetAt: number }>();
  app.use('/api/ai', (req, res, next) => {
    const now = Date.now();
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    let entry = requestCounts.get(ip);
    if (!entry || entry.resetAt <= now) { entry = { count: 0, resetAt: now + 60_000 }; requestCounts.set(ip, entry); }
    entry.count += 1;
    if (requestCounts.size > 2000) for (const [key, value] of requestCounts) if (value.resetAt <= now) requestCounts.delete(key);
    if (entry.count > 30) return void res.status(429).json({ error: 'Too many AI requests. Please wait one minute and try again.' });
    next();
  });

  app.get('/api/health', (_req, res) => void res.json({ ok: true }));

  const aborter = (res: Response) => {
    const c = new AbortController();
    res.on('close', () => c.abort());
    return c.signal;
  };
  const fail = (e: unknown, key: string) =>
    e instanceof AppError ? e : new AppError(`Could not reach the AI provider. Check your internet connection and endpoint. (${redact(String((e as NodeJS.ErrnoException)?.code ?? 'network error'), key)})`, 502);

  app.post('/api/ai/models', async (req, res) => {
    const { adapter, key, endpoint } = parseRequest(req);
    try {
      const up = await open(send, adapter.models({ key, endpoint }), key, aborter(res));
      res.json({ models: adapter.parseModels(JSON.parse(await readText(up.body))).filter((m) => typeof m === 'string').sort() });
    } catch (e) { throw fail(e, key); }
  });

  /** A real, tiny generation: "connected" is only reported if the chosen model actually answers. */
  app.post('/api/ai/test', async (req, res) => {
    const { adapter, key, endpoint, body } = parseRequest(req);
    const model = str(body.model, 'Model', 200);
    try {
      const up = await open(send, adapter.chat({ key, model, endpoint, system: 'Reply with OK.', messages: [{ role: 'user', content: 'OK?' }] }), key, aborter(res));
      for await (const data of sseData(up.body)) {
        if (data === '[DONE]') break;
        try { if (adapter.delta(JSON.parse(data))) return void res.json({ ok: true }); } catch { /* keep reading */ }
      }
      throw new AppError('The endpoint answered, but not with a recognised streaming AI response.', 502);
    } catch (e) { throw fail(e, key); }
  });

  app.post('/api/ai/chat', async (req, res) => {
    const { adapter, key, endpoint, body } = parseRequest(req);
    const model = str(body.model, 'Model', 200);
    const messages = parseMessages(body.messages);
    const system = BASE_PROMPT + contextPrompt(body.context);
    const signal = aborter(res);
    const event = (o: object) => res.write(`data: ${JSON.stringify(o)}\n\n`);
    try {
      const up = await open(send, adapter.chat({ key, model, endpoint, system, messages }), key, signal);
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
      let got = false;
      for await (const data of sseData(up.body)) {
        if (data === '[DONE]') break;
        let json: any;
        try { json = JSON.parse(data); } catch { continue; }
        if (json?.error) throw new AppError(redact(String(json.error.message ?? 'The provider reported an error.'), key), 502);
        const text = adapter.delta(json);
        if (text) { got = true; event({ text }); }
      }
      event(got ? { done: true } : { error: 'The model returned no text. Try rephrasing or choosing another model.' });
      res.end();
    } catch (e) {
      if (signal.aborted) return;
      if (!res.headersSent) throw fail(e, key);
      event({ error: fail(e, key).message });
      res.end();
    }
  });

  app.use('/api', (_req, res) => void res.status(404).json({ error: 'Not found.' }));

  const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
  if (existsSync(dist)) {
    app.use(express.static(dist));
    app.use((req, res, next) => (req.method === 'GET' ? res.sendFile('index.html', { root: dist }) : next()));
  }

  // Never log request objects, headers or bodies: they can contain the user's key.
  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    const known = err instanceof AppError;
    const status = known ? err.status : err?.type ? err.status : 500;
    if (status === 500) console.error('Unexpected server error:', err?.name);
    res.status(status).json({ error: known ? err.message : 'The request could not be processed.' });
  };
  app.use(onError);
  return app;
}
