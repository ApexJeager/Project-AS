import { ASTRONAUT_SYSTEM_PROMPT, generateLocalAssistantResponse } from '../services/geminiService.ts';

export type AIProvider = 'nemotron' | 'gemini' | 'local';

export interface ChatTurn {
  role: 'user' | 'model';
  text: string;
}

/** Why the local rules engine answered instead of the requested provider. */
export type FallbackReason = 'no_key' | 'key_rejected' | 'provider_error';

export interface ChatResult {
  text: string;
  provider: AIProvider;
  fallback: boolean;
  fallbackReason?: FallbackReason;
}

type RemoteProvider = Exclude<AIProvider, 'local'>;

export class AIProviderError extends Error {
  constructor(readonly status: number, detail: string) {
    super(`AI provider error (${status}): ${detail.slice(0, 300)}`);
  }
}

/** Last failure per provider (in memory), shown in the Dev console. Cleared on success. */
const lastFailures = new Map<RemoteProvider, { reason: FallbackReason; at: string }>();

function classifyFailure(error: unknown): FallbackReason {
  return error instanceof AIProviderError && (error.status === 401 || error.status === 403)
    ? 'key_rejected'
    : 'provider_error';
}

const MAX_TURNS = 30;
const MAX_TEXT_LENGTH = 4000;
const REQUEST_TIMEOUT_MS = 30_000;

export function isAIProvider(value: unknown): value is AIProvider {
  return value === 'nemotron' || value === 'gemini' || value === 'local';
}

/** Validates and trims a chat history coming from the browser. Returns null when invalid. */
export function sanitizeHistory(value: unknown): ChatTurn[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const turns: ChatTurn[] = [];
  for (const item of value.slice(-MAX_TURNS)) {
    if (!item || typeof item !== 'object') return null;
    const { role, text } = item as Record<string, unknown>;
    if ((role !== 'user' && role !== 'model') || typeof text !== 'string') return null;
    turns.push({ role, text: text.slice(0, MAX_TEXT_LENGTH) });
  }
  if (turns[turns.length - 1].role !== 'user' || !turns[turns.length - 1].text.trim()) return null;
  return turns;
}

export interface ProviderStatus {
  nemotron: boolean;
  gemini: boolean;
  /** Most recent failure per provider since the server started, if any. */
  lastFailure: Partial<Record<RemoteProvider, { reason: FallbackReason; at: string }>>;
}

export function getConfiguredProviders(): ProviderStatus {
  return {
    nemotron: Boolean(process.env.NVIDIA_API_KEY?.trim()),
    gemini: Boolean(process.env.GEMINI_API_KEY?.trim()),
    lastFailure: Object.fromEntries(lastFailures),
  };
}

/** Exposed for tests only. */
export function resetProviderFailures() {
  lastFailures.clear();
}

async function postJson(url: string, headers: Record<string, string>, body: unknown): Promise<any> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new AIProviderError(response.status, detail);
  }
  return response.json();
}

async function callNemotron(turns: ChatTurn[], apiKey: string): Promise<string> {
  const model = process.env.NVIDIA_MODEL?.trim() || 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning';
  const data = await postJson('https://integrate.api.nvidia.com/v1/chat/completions', { Authorization: `Bearer ${apiKey}` }, {
    model,
    messages: [
      { role: 'system', content: ASTRONAUT_SYSTEM_PROMPT },
      ...turns.map(turn => ({ role: turn.role === 'model' ? 'assistant' : 'user', content: turn.text })),
    ],
    temperature: 0.7,
    top_p: 0.95,
    max_tokens: 1024,
    stream: false,
  });
  const text = data?.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) throw new Error('Nemotron returned an empty response');
  return text;
}

async function callGemini(turns: ChatTurn[], apiKey: string): Promise<string> {
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
  // The key goes in a header, never in the URL, so it does not end up in logs.
  const data = await postJson(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    { 'x-goog-api-key': apiKey },
    {
      systemInstruction: { parts: [{ text: ASTRONAUT_SYSTEM_PROMPT }] },
      contents: turns.map(turn => ({ role: turn.role, parts: [{ text: turn.text }] })),
      generationConfig: { temperature: 0.7, topP: 0.95, maxOutputTokens: 1024 },
    },
  );
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof text !== 'string' || !text.trim()) throw new Error('Gemini returned an empty response');
  return text;
}

/**
 * Sends the conversation to the requested provider using the server-side key
 * (or a key the user supplied for this request). Falls back to the local rules engine.
 */
export async function generateChatReply(provider: AIProvider, turns: ChatTurn[], userKey?: string): Promise<ChatResult> {
  const lastText = turns[turns.length - 1].text;
  const local = (fallbackReason?: FallbackReason): ChatResult => ({
    text: generateLocalAssistantResponse(lastText),
    provider: 'local',
    fallback: provider !== 'local',
    ...(fallbackReason ? { fallbackReason } : {}),
  });

  if (provider === 'local') return local();
  const envKey = provider === 'nemotron' ? process.env.NVIDIA_API_KEY : process.env.GEMINI_API_KEY;
  const apiKey = (userKey || envKey || '').trim();
  if (!apiKey) return local('no_key');

  try {
    const text = provider === 'nemotron' ? await callNemotron(turns, apiKey) : await callGemini(turns, apiKey);
    lastFailures.delete(provider);
    return { text, provider, fallback: false };
  } catch (error) {
    const reason = classifyFailure(error);
    lastFailures.set(provider, { reason, at: new Date().toISOString() });
    console.warn(`AI provider ${provider} failed (${reason}), using local fallback:`, error instanceof Error ? error.message : error);
    return local(reason);
  }
}
