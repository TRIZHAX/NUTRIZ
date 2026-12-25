export interface ChatMessage { role: 'user' | 'assistant'; content: string }
export interface UpstreamRequest { url: string; method: 'GET' | 'POST'; headers: Record<string, string>; body?: unknown }
export interface Adapter {
  chat(o: { key: string; model: string; system: string; messages: ChatMessage[]; endpoint?: string }): UpstreamRequest;
  /** Extracts text from one streamed SSE JSON payload. */
  delta(data: any): string;
  models(o: { key: string; endpoint?: string }): UpstreamRequest;
  parseModels(data: any): string[];
}

const openAiStyle = (base: (endpoint?: string) => string): Adapter => ({
  chat: ({ key, model, system, messages, endpoint }) => ({
    url: `${base(endpoint)}/chat/completions`, method: 'POST',
    headers: { authorization: `Bearer ${key}` },
    body: { model, stream: true, messages: [{ role: 'system', content: system }, ...messages] },
  }),
  delta: (d) => d?.choices?.[0]?.delta?.content ?? '',
  models: ({ key, endpoint }) => ({ url: `${base(endpoint)}/models`, method: 'GET', headers: { authorization: `Bearer ${key}` } }),
  parseModels: (d) => (d?.data ?? []).map((m: any) => m.id),
});

const gemini: Adapter = {
  chat: ({ key, model, system, messages }) => ({
    url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model.replace(/^models\//, ''))}:streamGenerateContent?alt=sse`,
    method: 'POST', headers: { 'x-goog-api-key': key },
    body: {
      systemInstruction: { parts: [{ text: system }] },
      contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
    },
  }),
  delta: (d) => (d?.candidates?.[0]?.content?.parts ?? []).filter((p: any) => !p.thought).map((p: any) => p.text ?? '').join(''),
  models: ({ key }) => ({ url: 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', method: 'GET', headers: { 'x-goog-api-key': key } }),
  parseModels: (d) => (d?.models ?? []).filter((m: any) => m.supportedGenerationMethods?.includes('generateContent')).map((m: any) => m.name.replace(/^models\//, '')),
};

const anthropic: Adapter = {
  chat: ({ key, model, system, messages }) => ({
    url: 'https://api.anthropic.com/v1/messages', method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: { model, system, messages, max_tokens: 4096, stream: true },
  }),
  delta: (d) => (d?.type === 'content_block_delta' && d.delta?.type === 'text_delta' ? d.delta.text : ''),
  models: ({ key }) => ({ url: 'https://api.anthropic.com/v1/models?limit=100', method: 'GET', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' } }),
  parseModels: (d) => (d?.data ?? []).map((m: any) => m.id),
};

export const ADAPTERS: Record<string, Adapter> = {
  gemini,
  openai: openAiStyle(() => 'https://api.openai.com/v1'),
  anthropic,
  openrouter: openAiStyle(() => 'https://openrouter.ai/api/v1'),
  custom: openAiStyle((endpoint) => endpoint!.replace(/\/+$/, '').replace(/\/chat\/completions$/, '')),
};
