import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Server } from 'node:http';
import { createApp } from './app.js';
import type { Transport } from './services/upstream.js';
import type { UpstreamRequest } from './providers/index.js';
import { isPublicIp, resolvePublic } from './utils/safety.js';

const KEY = 'sk-test-SECRET123456';
let seen: UpstreamRequest;
let status = 200;
const sse = (o: object) => `data: ${JSON.stringify(o)}\n\n`;
const fake: Transport = async (req) => {
  seen = req;
  if (status !== 200) return { status, body: (async function* () { yield JSON.stringify({ error: { message: `bad key ${KEY}` } }); })() };
  const host = new URL(req.url).hostname;
  const chunk = host.includes('google') ? { candidates: [{ content: { parts: [{ text: 'Hello' }] } }] }
    : host.includes('anthropic') ? { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Hello' } }
    : { choices: [{ delta: { content: 'Hello' } }] };
  const full = sse(chunk);
  // Split mid-event to exercise stream reassembly.
  return { status: 200, body: (async function* () { yield full.slice(0, 15); yield full.slice(15); })() };
};

let server: Server, base: string;
beforeAll(async () => {
  server = createApp(fake).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});
afterAll(() => { server.close(); });

const post = (path: string, body: object, headers: Record<string, string> = { 'x-ai-api-key': KEY }) =>
  fetch(`${base}/api/ai/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
const chat = (provider: string) => ({ provider, model: 'm1', endpoint: 'https://api.example.com/v1', messages: [{ role: 'user', content: 'hi' }] });

describe('adapters', () => {
  const cases = [
    ['gemini', 'generativelanguage.googleapis.com', 'x-goog-api-key'], ['openai', 'api.openai.com', 'authorization'],
    ['anthropic', 'api.anthropic.com', 'x-api-key'], ['openrouter', 'openrouter.ai', 'authorization'], ['custom', 'api.example.com', 'authorization'],
  ];
  it.each(cases)('%s streams and authenticates', async (provider, host, header) => {
    const res = await post('chat', chat(provider));
    expect(await res.text()).toContain('"text":"Hello"');
    expect(new URL(seen.url).hostname).toBe(host);
    expect(seen.headers[header]).toContain(KEY);
    expect(seen.url).not.toContain(KEY);
    expect((await post('test', chat(provider))).status).toBe(200);
  });
});

describe('errors and protections', () => {
  it('requires a key', async () => {
    const res = await post('chat', chat('openai'), {});
    expect(res.status).toBe(401);
    expect((await res.json()).error).toMatch(/Missing API key/);
  });
  it('explains temporary provider overloads (503) and never exposes the API key', async () => {
    status = 503;
    const text = await (await post('test', chat('openai'))).text();
    status = 200;
    expect(text).toContain('temporarily overloaded or unavailable (503)');
    expect(text).toContain('retry');
    expect(text).not.toContain(KEY);
  });
  it('never echoes the key in errors', async () => {
    status = 401;
    const text = await (await post('test', chat('openai'))).text();
    status = 200;
    expect(text).toContain('rejected');
    expect(text).not.toContain(KEY);
  });
  it('keeps the key and messages out of server logs', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
    await (await post('chat', chat('openai'))).text();
    status = 500;
    await (await post('chat', chat('openai'))).text();
    status = 200;
    const logged = JSON.stringify(spies.map((s) => s.mock.calls));
    spies.forEach((s) => s.mockRestore());
    expect(logged).not.toContain(KEY);
    expect(logged).not.toContain('"hi"');
  });
  it('rejects unknown providers, bad JSON and foreign origins', async () => {
    expect((await post('chat', chat('__proto__'))).status).toBe(400);
    expect((await fetch(`${base}/api/ai/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{' })).status).toBe(400);
    expect((await post('chat', chat('openai'), { 'x-ai-api-key': KEY, origin: 'https://evil.example' })).status).toBe(403);
  });
  it('blocks private and metadata addresses', async () => {
    for (const ip of ['127.0.0.1', '10.0.0.5', '192.168.1.1', '172.20.0.1', '169.254.169.254', '100.100.100.200', '0.0.0.0', '::1', 'fd00:ec2::254', 'fe80::1', '::ffff:127.0.0.1', '64:ff9b::7f00:1'])
      expect(isPublicIp(ip), ip).toBe(false);
    expect(isPublicIp('8.8.8.8')).toBe(true);
    for (const url of ['http://api.example.com', 'https://localhost/v1', 'https://127.0.0.1/v1', 'https://[::1]/v1', 'https://2130706433/v1', 'https://metadata.google.internal/', 'https://u:p@example.com'])
      await expect(resolvePublic(new URL(url)), url).rejects.toThrow();
    await expect(resolvePublic(new URL('https://sneaky.example'), async () => [{ address: '10.0.0.1', family: 4 }])).rejects.toThrow(/Private/);
  });
});
