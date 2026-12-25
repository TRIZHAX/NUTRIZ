import https from 'node:https';
import type { IncomingMessage } from 'node:http';
import type { UpstreamRequest } from '../providers/index.js';
import { AppError, resolvePublic } from '../utils/safety.js';

export interface UpstreamResponse { status: number; body: AsyncIterable<Buffer | string> }
export type Transport = (req: UpstreamRequest, signal: AbortSignal) => Promise<UpstreamResponse>;

/** https.request never follows redirects, so a public endpoint cannot bounce the request to a private one. */
export const transport: Transport = async (req, signal) => {
  const url = new URL(req.url);
  const pinned = await resolvePublic(url);
  const payload = req.body ? JSON.stringify(req.body) : undefined;
  const res = await new Promise<IncomingMessage>((resolve, reject) => {
    const r = https.request(url, {
      method: req.method, signal, agent: false,
      headers: { ...req.headers, accept: 'application/json, text/event-stream', ...(payload ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) } : {}) },
      lookup: ((_h: string, opts: { all?: boolean }, cb: Function) => (opts.all ? cb(null, [pinned]) : cb(null, pinned.address, pinned.family))) as never,
    }, resolve);
    r.setTimeout(60_000, () => r.destroy(new AppError('The AI provider took too long to respond.', 504)));
    r.on('error', reject);
    r.end(payload);
  });
  return { status: res.statusCode ?? 502, body: res };
};

export async function readText(body: AsyncIterable<Buffer | string>, max = 4_000_000) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of body) {
    const b = Buffer.from(c);
    if ((size += b.length) > max) throw new AppError('The provider response was too large.', 502);
    chunks.push(b);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/** Yields the data payload of each server-sent event. */
export async function* sseData(body: AsyncIterable<Buffer | string>) {
  const decoder = new TextDecoder();
  let buffer = '';
  for await (const chunk of body) {
    buffer += typeof chunk === 'string' ? chunk : decoder.decode(chunk, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop()!;
    if (buffer.length > 1_000_000) throw new AppError('Malformed stream from provider.', 502);
    for (const line of lines) if (line.startsWith('data:')) yield line.slice(5).trim();
  }
  if (buffer.startsWith('data:')) yield buffer.slice(5).trim();
}
