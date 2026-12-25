export type ProviderId = 'gemini' | 'openai' | 'anthropic' | 'openrouter' | 'custom';
export const PROVIDERS: Record<ProviderId, { label: string; model: string; models: string[] }> = {
  gemini: { label: 'Google Gemini', model: 'gemini-flash-latest', models: ['gemini-flash-latest'] },
  openai: { label: 'OpenAI', model: '', models: [] },
  anthropic: { label: 'Anthropic Claude', model: 'claude-sonnet-5-6', models: ['claude-sonnet-5-6', 'claude-haiku-5-5', 'claude-opus-5-6'] },
  openrouter: { label: 'OpenRouter', model: 'openrouter/auto', models: ['openrouter/auto'] },
  custom: { label: 'Custom (OpenAI-compatible)', model: '', models: [] },
};
export interface Credentials { provider: ProviderId; model: string; endpoint: string; key: string }

async function post(path: string, c: Credentials, extra: object, signal?: AbortSignal) {
  let res: Response;
  try {
    res = await fetch(`/api/ai/${path}`, {
      method: 'POST', signal, cache: 'no-store', credentials: 'omit',
      headers: { 'content-type': 'application/json', 'x-ai-api-key': c.key },
      body: JSON.stringify({ provider: c.provider, model: c.model, endpoint: c.endpoint || undefined, ...extra }),
    });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new Error('Cannot reach the NUTRIX server. Make sure it is still running.');
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? 'The NUTRIX server is not responding correctly. Make sure it is running.');
  }
  return res;
}

export const testConnection = async (c: Credentials) => { await post('test', c, {}); };
export const listModels = async (c: Credentials): Promise<string[]> => (await (await post('models', c, {})).json()).models;

export async function streamChat(c: Credentials, messages: { role: string; content: string }[], context: object | undefined, signal: AbortSignal, onText: (t: string) => void) {
  const res = await post('chat', c, { messages, context }, signal);
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop()!;
    for (const e of events) {
      const data = JSON.parse(e.replace(/^data: /, ''));
      if (data.error) throw new Error(data.error);
      if (data.done) return;
      onText(data.text);
    }
  }
  throw new Error('The response was interrupted.');
}
