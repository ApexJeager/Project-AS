import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateChatReply, getConfiguredProviders, resetProviderFailures } from './ai';

const question = [{ role: 'user' as const, text: 'Combien de points vaut la Bible ?' }];

describe('AI provider fallback', () => {
  const savedKey = process.env.NVIDIA_API_KEY;

  beforeEach(() => {
    resetProviderFailures();
    process.env.NVIDIA_API_KEY = 'test-key';
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (savedKey === undefined) delete process.env.NVIDIA_API_KEY;
    else process.env.NVIDIA_API_KEY = savedKey;
  });

  it('reports a refused key and remembers it for the Dev console', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"detail":"Authorization failed"}', { status: 403 })));
    const reply = await generateChatReply('nemotron', question);

    expect(reply).toEqual(expect.objectContaining({ provider: 'local', fallback: true, fallbackReason: 'key_rejected' }));
    expect(reply.text).toContain('50 points');
    expect(getConfiguredProviders().lastFailure.nemotron?.reason).toBe('key_rejected');
  });

  it('reports other provider errors separately', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('busy', { status: 503 })));
    const reply = await generateChatReply('nemotron', question);
    expect(reply.fallbackReason).toBe('provider_error');
  });

  it('reports a missing key without calling the provider', async () => {
    delete process.env.NVIDIA_API_KEY;
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const reply = await generateChatReply('nemotron', question);
    expect(reply.fallbackReason).toBe('no_key');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('clears the remembered failure after a successful answer', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 401 })));
    await generateChatReply('nemotron', question);
    expect(getConfiguredProviders().lastFailure.nemotron).toBeDefined();

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ choices: [{ message: { content: 'Bonjour !' } }] })));
    const reply = await generateChatReply('nemotron', question);
    expect(reply).toEqual({ text: 'Bonjour !', provider: 'nemotron', fallback: false });
    expect(getConfiguredProviders().lastFailure.nemotron).toBeUndefined();
  });
});
