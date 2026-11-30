import { ASTRONAUT_SYSTEM_PROMPT, generateLocalAssistantResponse } from '../services/geminiService.ts';

export type AIProvider = 'nemotron' | 'gemini' | 'local';

export interface ChatTurn {
  role: 'user' | 'model';
  text: string;
}

export interface ChatResult {
  text: string;
  provider: AIProvider;
  fallback: boolean;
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

export function getConfiguredProviders(): Record<Exclude<AIProvider, 'local'>, boolean> {
  return {
    nemotron: Boolean(process.env.NVIDIA_API_KEY?.trim()),
    gemini: Boolean(process.env.GEMINI_API_KEY?.trim()),
  };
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
    throw new Error(`AI provider error (${response.status}): ${detail.slice(0, 300)}`);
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
  const local = (): ChatResult => ({ text: generateLocalAssistantResponse(lastText), provider: 'local', fallback: provider !== 'local' });

  if (provider === 'local') return local();
  const envKey = provider === 'nemotron' ? process.env.NVIDIA_API_KEY : process.env.GEMINI_API_KEY;
  const apiKey = (userKey || envKey || '').trim();
  if (!apiKey) return local();

  try {
    const text = provider === 'nemotron' ? await callNemotron(turns, apiKey) : await callGemini(turns, apiKey);
    return { text, provider, fallback: false };
  } catch (error) {
    console.warn(`AI provider ${provider} failed, using local fallback:`, error instanceof Error ? error.message : error);
    return local();
  }
}
