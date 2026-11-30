import { ChatMessage, generateLocalAssistantResponse } from './geminiService';
import { api, type AiFallbackReason } from './api';
export type { ChatMessage };

export type AIProvider = 'nemotron' | 'gemini' | 'local';

export interface AIServiceConfig {
  provider: AIProvider;
  /** Optional personal key. When empty, the server uses its own configured key. */
  apiKey?: string;
}

export interface ChatReply {
  text: string;
  /** Set when the local rules engine answered instead of the chosen provider. */
  fallbackReason?: AiFallbackReason | 'server_unreachable';
}

/** Short French explanation shown under a fallback answer. */
export function describeFallback(provider: AIProvider, reason: ChatReply['fallbackReason']): string | undefined {
  const label = getProviderLabel(provider);
  switch (reason) {
    case 'no_key':
      return `Réponse du moteur local : aucune clé ${label} n'est configurée.`;
    case 'key_rejected':
      return `Réponse du moteur local : la clé ${label} a été refusée (révoquée ou invalide).`;
    case 'provider_error':
      return `Réponse du moteur local : ${label} est momentanément indisponible.`;
    case 'server_unreachable':
      return 'Réponse du moteur local : le serveur est injoignable.';
    default:
      return undefined;
  }
}

/**
 * Sends the conversation to the server, which calls the AI provider with a
 * server-side key. API keys are never bundled into the browser code.
 * Falls back to the local knowledge engine if the server cannot be reached,
 * and always says when a fallback happened.
 */
export async function sendChatMessage(messages: ChatMessage[], config: AIServiceConfig): Promise<ChatReply> {
  const lastUserMessage = messages[messages.length - 1]?.text || '';
  if (config.provider === 'local') return { text: generateLocalAssistantResponse(lastUserMessage) };

  try {
    const result = await api.chat(
      config.provider,
      messages.map(({ role, text }) => ({ role, text })),
      config.apiKey?.trim() || undefined,
    );
    return result.fallback ? { text: result.text, fallbackReason: result.fallbackReason ?? 'provider_error' } : { text: result.text };
  } catch (error) {
    console.warn('AI request failed, using local fallback:', error);
    return { text: generateLocalAssistantResponse(lastUserMessage), fallbackReason: 'server_unreachable' };
  }
}

export function isAIProvider(value: unknown): value is AIProvider {
  return value === 'nemotron' || value === 'gemini' || value === 'local';
}

export function getDefaultProvider(): AIProvider {
  // The server falls back to the local engine when no key is configured.
  return 'nemotron';
}

export function getProviderLabel(provider: AIProvider): string {
  switch (provider) {
    case 'nemotron':
      return 'NVIDIA Nemotron';
    case 'gemini':
      return 'Google Gemini';
    case 'local':
      return 'Moteur de règles local';
    default:
      return provider;
  }
}
