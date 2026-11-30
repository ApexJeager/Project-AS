import { ChatMessage, generateLocalAssistantResponse } from './geminiService';
import { api } from './api';
export type { ChatMessage };

export type AIProvider = 'nemotron' | 'gemini' | 'local';

export interface AIServiceConfig {
  provider: AIProvider;
  /** Optional personal key. When empty, the server uses its own configured key. */
  apiKey?: string;
}

/**
 * Sends the conversation to the server, which calls the AI provider with a
 * server-side key. API keys are never bundled into the browser code.
 * Falls back to the local knowledge engine if the server cannot be reached.
 */
export async function sendChatMessage(messages: ChatMessage[], config: AIServiceConfig): Promise<string> {
  const lastUserMessage = messages[messages.length - 1]?.text || '';
  if (config.provider === 'local') return generateLocalAssistantResponse(lastUserMessage);

  try {
    const result = await api.chat(
      config.provider,
      messages.map(({ role, text }) => ({ role, text })),
      config.apiKey?.trim() || undefined,
    );
    return result.text;
  } catch (error) {
    console.warn('AI request failed, using local fallback:', error);
    return generateLocalAssistantResponse(lastUserMessage);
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
