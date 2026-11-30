import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Server } from 'node:http';
import * as db from './src/db/index.ts';

const users = vi.hoisted(() => [
  { id: 'user_dev_1', name: 'Justin (Dev)', role: 'Dev', color_group: null, pinCode: '1926', createdAt: new Date().toISOString() },
  { id: 'user_pilote_red', name: 'Sarah (Pilote)', role: 'Pilote', color_group: 'Red', pinCode: '1001', createdAt: new Date().toISOString() },
  { id: 'user_copilote_red', name: 'Marc (Co-Pilote)', role: 'Co-Pilote', color_group: 'Red', pinCode: '2001', createdAt: new Date().toISOString() },
]);

vi.mock('./src/db/index.ts', () => ({
  ensureSchema: vi.fn().mockResolvedValue(undefined),
  findChild: vi.fn().mockResolvedValue(undefined),
  findUser: vi.fn(async (id: string) => users.find(user => user.id === id)),
  insertChild: vi.fn(),
  insertUser: vi.fn(),
  insertUsers: vi.fn(),
  listAttendances: vi.fn().mockResolvedValue([]),
  listChildren: vi.fn().mockResolvedValue([]),
  listGradings: vi.fn().mockResolvedValue([]),
  listReports: vi.fn().mockResolvedValue([]),
  listUsers: vi.fn().mockResolvedValue(users),
  resetDatabase: vi.fn(),
  updateChild: vi.fn(),
  updateUserPin: vi.fn(async (id: string) => users.find(user => user.id === id)),
  upsertAttendance: vi.fn(),
  upsertGrading: vi.fn(),
  upsertReport: vi.fn(),
  deleteChild: vi.fn(),
  deleteUser: vi.fn(),
  deleteDatabaseRow: vi.fn(),
  findDatabaseRow: vi.fn().mockResolvedValue(undefined),
  insertDatabaseRow: vi.fn(),
  listDatabaseRows: vi.fn().mockResolvedValue([]),
  updateDatabaseRow: vi.fn(),
}));

describe('Express API', () => {
  let server: Server;
  let baseUrl: string;

  async function login(userId: string, pin: string): Promise<string> {
    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ user_id: userId, pin }),
    });
    expect(response.status).toBe(200);
    const { token } = await response.json();
    return token;
  }

  const loginDev = () => login('user_dev_1', '1926');

  async function call(token: string, method: string, path: string, body?: unknown) {
    return fetch(`${baseUrl}${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  type ChildRecord = NonNullable<Awaited<ReturnType<typeof db.findChild>>>;

  function childRecord(overrides: Partial<ChildRecord> = {}): ChildRecord {
    return {
      id: 'child_1',
      firstName: 'Ada',
      lastName: 'Lovelace',
      colorGroup: 'Red',
      status: 'Qualified Astronaute',
      qualificationProgress: { consecutive_weeks: 3, recited_astronaut_verse: true, recited_motto: true, recited_nt_books: true },
      currentRank: 'Astronaute',
      totalAccumulatedPoints: 0,
      createdAt: '2026-01-01T00:00:00.000Z',
      ...overrides,
    };
  }

  beforeEach(async () => {
    vi.clearAllMocks();
    const { resetLoginRateLimits } = await import('./server.ts');
    resetLoginRateLimits();
  });

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.VERCEL = '1';
    process.env.AUTH_SECRET = 'test-secret-for-api-tests';
    const { startServer } = await import('./server.ts');
    const app = await startServer();
    await new Promise<void>(resolve => {
      server = app.listen(0, () => resolve());
    });
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Test server did not bind to a TCP port.');
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  });

  it('returns a healthy database status', async () => {
    const response = await fetch(`${baseUrl}/api/health`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok', database: 'connected' });
  });

  it('returns public login profiles without PINs', async () => {
    const response = await fetch(`${baseUrl}/api/auth/users`);
    expect(response.status).toBe(200);
    const profiles = await response.json();
    expect(profiles[0]).toEqual({ id: 'user_dev_1', name: 'Justin (Dev)', role: 'Dev', color_group: null });
    expect(JSON.stringify(profiles)).not.toMatch(/pin/i);
  });

  it('rejects an invalid login PIN', async () => {
    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ user_id: 'user_dev_1', pin: '0000' }),
    });
    expect(response.status).toBe(401);
  });

  it('authenticates the seeded Dev user and protects API routes', async () => {
    const login = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ user_id: 'user_dev_1', pin: '1926' }),
    });
    expect(login.status).toBe(200);
    const { token } = await login.json();

    const children = await fetch(`${baseUrl}/api/children`, {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(children.status).toBe(200);
    expect(await children.json()).toEqual([]);
  });

  it('lets a Dev list users without exposing PIN material', async () => {
    vi.mocked(db.listDatabaseRows).mockResolvedValueOnce([{
      id: 'user_dev_1',
      name: 'Justin (Dev)',
      role: 'Dev',
      color_group: null,
      created_at: '2026-01-01T00:00:00.000Z',
      pin_code: 'secret',
      pinCode: '1926',
      hash: 'secret-hash',
    }] as any);
    const token = await loginDev();
    const response = await fetch(`${baseUrl}/api/database/users/rows`, {
      headers: { authorization: `Bearer ${token}` },
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([{
      id: 'user_dev_1',
      name: 'Justin (Dev)',
      role: 'Dev',
      color_group: null,
      created_at: '2026-01-01T00:00:00.000Z',
    }]);
  });

  it('rejects tables outside the database manager allowlist', async () => {
    const token = await loginDev();
    const response = await fetch(`${baseUrl}/api/database/private_data/rows`, {
      headers: { authorization: `Bearer ${token}` },
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'Table invalide.' });
  });

  it('derives grading points and recorded_by when creating a grading', async () => {
    vi.mocked(db.findChild).mockResolvedValueOnce({
      id: 'child_1',
      firstName: 'Ada',
      lastName: 'Lovelace',
      colorGroup: 'Red',
      status: 'Recruit',
      qualificationProgress: {},
      currentRank: 'Recruit',
      totalAccumulatedPoints: 0,
      createdAt: '2026-01-01T00:00:00.000Z',
    });
    vi.mocked(db.insertDatabaseRow).mockImplementationOnce(async (_table, value) => ({
      ...value,
      created_at: '2026-01-01T00:00:00.000Z',
    }) as any);
    const token = await loginDev();
    const response = await fetch(`${baseUrl}/api/database/daily_gradings/rows`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        id: 'grading_1',
        child_id: 'child_1',
        date: '2026-01-02',
        recorded_by: 'another_user',
        presence: true,
        punctuality: true,
        good_behavior: false,
        verse_of_the_day: true,
        bible: false,
        cleanliness: true,
        scarf: false,
        visitors_count: 2,
        total_day_points: 999999,
      }),
    });

    expect(response.status).toBe(201);
    expect(db.insertDatabaseRow).toHaveBeenCalledWith('daily_gradings', expect.objectContaining({
      recorded_by: 'user_dev_1',
      total_day_points: 190,
    }));
    expect(await response.json()).toEqual(expect.objectContaining({
      recorded_by: 'user_dev_1',
      total_day_points: 190,
    }));
  });

  it('rejects unauthenticated database manager requests', async () => {
    const response = await fetch(`${baseUrl}/api/database/users/rows`);
    expect(response.status).toBe(401);
  });

  it('returns JSON 404 for unknown API routes', async () => {
    const token = await loginDev();
    const response = await call(token, 'GET', '/api/does-not-exist');
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'Route API introuvable.' });
  });

  it('requires an explicit confirmation to reset and always keeps the requesting Dev', async () => {
    const token = await loginDev();
    const refused = await call(token, 'POST', '/api/reset', {});
    expect(refused.status).toBe(400);
    expect(db.resetDatabase).not.toHaveBeenCalled();

    const accepted = await call(token, 'POST', '/api/reset', { confirm: 'RESET' });
    expect(accepted.status).toBe(200);
    expect(db.resetDatabase).toHaveBeenCalledWith('user_dev_1');
  });

  it('forbids non-Dev users from resetting the database', async () => {
    const token = await login('user_pilote_red', '1001');
    const response = await call(token, 'POST', '/api/reset', { confirm: 'RESET' });
    expect(response.status).toBe(403);
    expect(db.resetDatabase).not.toHaveBeenCalled();
  });

  it('resets a PIN with POST and returns a 4-digit PIN (the old GET route is gone)', async () => {
    const token = await loginDev();
    const response = await call(token, 'POST', '/api/users/user_pilote_red/pin/reset');
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.pin).toMatch(/^\d{4}$/);
    expect(db.updateUserPin).toHaveBeenCalledWith('user_pilote_red', expect.stringMatching(/^scrypt\$/));

    const legacy = await call(token, 'GET', '/api/users/user_pilote_red/pin');
    expect(legacy.status).toBe(404);
  });

  it('ignores client-supplied points and rank when creating a child', async () => {
    vi.mocked(db.insertChild).mockImplementationOnce(async value => ({ ...value, createdAt: '2026-01-01T00:00:00.000Z' }));
    const token = await login('user_copilote_red', '2001');
    const response = await call(token, 'POST', '/api/children', {
      id: 'child_new', first_name: 'Tim', last_name: 'Doe', color_group: 'Red',
      status: 'Qualified Astronaute', current_rank: 'Amiral Suprême', total_accumulated_points: 99999,
    });
    expect(response.status).toBe(201);
    expect(db.insertChild).toHaveBeenCalledWith(expect.objectContaining({
      status: 'Recruit', currentRank: 'Recruit', totalAccumulatedPoints: 0,
    }));
  });

  it('does not let a Co-Pilote change rank, status or qualification', async () => {
    vi.mocked(db.findChild).mockResolvedValueOnce(childRecord({ totalAccumulatedPoints: 5000 }));
    const token = await login('user_copilote_red', '2001');
    const response = await call(token, 'PUT', '/api/children/child_1', { current_rank: 'Apprenti' });
    expect(response.status).toBe(403);
    expect(db.updateChild).not.toHaveBeenCalled();
  });

  it('refuses a Pilote promotion without enough points', async () => {
    vi.mocked(db.findChild).mockResolvedValueOnce(childRecord({ totalAccumulatedPoints: 600 }));
    const token = await login('user_pilote_red', '1001');
    const response = await call(token, 'PUT', '/api/children/child_1', { current_rank: 'Apprenti' });
    expect(response.status).toBe(400);
    expect(db.updateChild).not.toHaveBeenCalled();
  });

  it('allows a Pilote promotion to the next rank once eligible', async () => {
    const child = childRecord({ totalAccumulatedPoints: 1000 });
    vi.mocked(db.findChild).mockResolvedValueOnce(child);
    vi.mocked(db.updateChild).mockResolvedValueOnce({ ...child, currentRank: 'Apprenti' });
    const token = await login('user_pilote_red', '1001');
    const response = await call(token, 'PUT', '/api/children/child_1', { current_rank: 'Apprenti' });
    expect(response.status).toBe(200);
    expect(db.updateChild).toHaveBeenCalledWith('child_1', expect.objectContaining({ currentRank: 'Apprenti' }));
  });

  it('saves attendance and recomputes the child total when a grading is posted', async () => {
    const child = childRecord({ status: 'Recruit', currentRank: 'Recruit', qualificationProgress: {} });
    vi.mocked(db.findChild).mockResolvedValue(child);
    vi.mocked(db.upsertGrading).mockImplementationOnce(async value => ({ ...value, createdAt: '2026-01-01T00:00:00.000Z' }));
    vi.mocked(db.listGradings).mockResolvedValueOnce([
      { id: 'g1', childId: 'child_1', date: '2026-01-04', recordedBy: 'x', presence: true, punctuality: true, goodBehavior: true,
        verseOfTheDay: true, bible: true, cleanliness: true, scarf: true, visitorsCount: 0, totalDayPoints: 250, createdAt: '' },
      { id: 'g2', childId: 'child_1', date: '2026-01-11', recordedBy: 'x', presence: true, punctuality: false, goodBehavior: false,
        verseOfTheDay: false, bible: false, cleanliness: false, scarf: false, visitorsCount: 0, totalDayPoints: 30, createdAt: '' },
    ]);
    try {
      const token = await login('user_copilote_red', '2001');
      const response = await call(token, 'POST', '/api/gradings', {
        id: 'g2', child_id: 'child_1', date: '2026-01-11', presence: true, visitors_count: 0, total_day_points: 99999,
      });

      expect(response.status).toBe(200);
      expect(db.upsertGrading).toHaveBeenCalledWith(expect.objectContaining({ totalDayPoints: 30, recordedBy: 'user_copilote_red' }));
      expect(db.upsertAttendance).toHaveBeenCalledWith(expect.objectContaining({ childId: 'child_1', date: '2026-01-11', status: 'Present' }));
      expect(db.updateChild).toHaveBeenCalledWith('child_1', expect.objectContaining({
        totalAccumulatedPoints: 280,
        qualificationProgress: expect.objectContaining({ consecutive_weeks: 2 }),
      }));
    } finally {
      vi.mocked(db.findChild).mockResolvedValue(undefined);
    }
  });

  it('updates the existing monthly report instead of creating a duplicate', async () => {
    vi.mocked(db.listReports).mockResolvedValueOnce([
      { id: 'r-existing', colorGroup: 'Red', monthYear: '2026-01', content: 'old', status: 'Draft', updatedAt: '' },
    ]);
    vi.mocked(db.upsertReport).mockImplementationOnce(async value => ({ ...value, updatedAt: '' }));
    const token = await login('user_pilote_red', '1001');
    const response = await call(token, 'POST', '/api/reports', {
      id: 'r-new', color_group: 'Red', month_year: '2026-01', content: 'new', status: 'Submitted',
    });
    expect(response.status).toBe(200);
    expect(db.upsertReport).toHaveBeenCalledWith(expect.objectContaining({ id: 'r-existing', content: 'new' }));
  });

  it('blocks leaders from editing a report that was already reviewed', async () => {
    vi.mocked(db.listReports).mockResolvedValueOnce([
      { id: 'r-existing', colorGroup: 'Red', monthYear: '2026-01', content: 'old', status: 'Reviewed', updatedAt: '' },
    ]);
    const token = await login('user_pilote_red', '1001');
    const response = await call(token, 'POST', '/api/reports', {
      id: 'r-new', color_group: 'Red', month_year: '2026-01', content: 'changed', status: 'Submitted',
    });
    expect(response.status).toBe(403);
    expect(db.upsertReport).not.toHaveBeenCalled();
  });

  it('answers AI chat on the server and falls back to local rules without a key', async () => {
    const saved = { nvidia: process.env.NVIDIA_API_KEY, gemini: process.env.GEMINI_API_KEY };
    delete process.env.NVIDIA_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const token = await login('user_pilote_red', '1001');
      const status = await call(token, 'GET', '/api/ai/status');
      expect(await status.json()).toEqual(expect.objectContaining({ nemotron: false, gemini: false }));

      const response = await call(token, 'POST', '/api/ai/chat', {
        provider: 'nemotron',
        messages: [{ role: 'user', text: 'Combien de points vaut la Bible ?' }],
      });
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body).toEqual(expect.objectContaining({ provider: 'local', fallback: true, fallbackReason: 'no_key' }));
      expect(body.text).toContain('50 points');

      const invalid = await call(token, 'POST', '/api/ai/chat', { provider: 'nemotron', messages: [] });
      expect(invalid.status).toBe(400);
    } finally {
      if (saved.nvidia !== undefined) process.env.NVIDIA_API_KEY = saved.nvidia;
      if (saved.gemini !== undefined) process.env.GEMINI_API_KEY = saved.gemini;
    }
  });

  it('rate-limits repeated wrong PINs but never counts successful logins', async () => {
    for (let i = 0; i < 15; i += 1) await login('user_pilote_red', '1001');

    const wrong = () => fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ user_id: 'user_pilote_red', pin: '9999' }),
    });
    for (let i = 0; i < 10; i += 1) expect((await wrong()).status).toBe(401);
    expect((await wrong()).status).toBe(429);
  });
});
