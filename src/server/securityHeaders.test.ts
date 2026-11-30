import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BASE_SECURITY_HEADERS, PRODUCTION_SECURITY_HEADERS } from './securityHeaders';

describe('security headers', () => {
  it('vercel.json sends exactly the same headers as the Express server in production', () => {
    const vercel = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'));
    const rule = vercel.headers.find((entry: { source: string }) => entry.source === '/(.*)');
    const fromVercel = Object.fromEntries(rule.headers.map((header: { key: string; value: string }) => [header.key, header.value]));
    expect(fromVercel).toEqual({ ...BASE_SECURITY_HEADERS, ...PRODUCTION_SECURITY_HEADERS });
  });

  it('blocks framing and inline scripts', () => {
    const csp = PRODUCTION_SECURITY_HEADERS['Content-Security-Policy'];
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
  });
});
