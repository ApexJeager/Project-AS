import { User, Child, DailyGrading, Attendance, MonthlyReport, DatabaseRow, DatabaseTable } from '../types';

const TOKEN_KEY = 'astronautes_session_token';

export type AiFallbackReason = 'no_key' | 'key_rejected' | 'provider_error';

export interface AiStatus {
  nemotron: boolean;
  gemini: boolean;
  lastFailure?: Partial<Record<'nemotron' | 'gemini', { reason: AiFallbackReason; at: string }>>;
}

let authExpired = false;

function getToken(): string | null {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}

function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch { /* private browsing can disable storage */ }
  authExpired = false;
}

async function request<T>(url: string, options: RequestInit = {}, authenticated = true): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const token = authenticated ? getToken() : null;
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(url, { ...options, headers });
  // Only a token that was actually sent can "expire"; anonymous 401s stay silent.
  if (res.status === 401 && token) {
    setToken(null);
    if (!authExpired) {
      authExpired = true;
      window.dispatchEvent(new CustomEvent('astronautes:auth-expired'));
    }
  }
  if (!res.ok) {
    let message = 'La requête a échoué.';
    try {
      const body = await res.json();
      if (typeof body.error === 'string') message = body.error;
    } catch { /* use generic message */ }
    throw new Error(message);
  }
  return res.status === 204 ? undefined as T : res.json();
}

export const api = {
  async getLoginUsers(): Promise<User[]> {
    return request<User[]>('/api/auth/users', {}, false);
  },

  async login(userId: string, pin: string): Promise<User> {
    const result = await request<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ user_id: userId, pin }),
    }, false);
    setToken(result.token);
    return result.user;
  },

  logout() { setToken(null); },

  hasSession(): boolean { return Boolean(getToken()); },

  async getUsers(): Promise<User[]> { return request<User[]>('/api/users'); },
  async createUser(user: Partial<User>): Promise<User> {
    return request<User>('/api/users', { method: 'POST', body: JSON.stringify(user) });
  },
  async updateUserPin(id: string, pinCode: string): Promise<User> {
    return request<User>(`/api/users/${id}/pin`, { method: 'PUT', body: JSON.stringify({ pinCode }) });
  },
  async resetAndRevealPin(id: string): Promise<{ pin: string; user: User }> {
    return request<{ pin: string; user: User }>(`/api/users/${encodeURIComponent(id)}/pin/reset`, { method: 'POST' });
  },
  async deleteUser(id: string): Promise<void> {
    await request<void>(`/api/users/${id}`, { method: 'DELETE' });
  },

  async getChildren(): Promise<Child[]> { return request<Child[]>('/api/children'); },
  async createChild(child: Partial<Child>): Promise<Child> {
    return request<Child>('/api/children', { method: 'POST', body: JSON.stringify(child) });
  },
  async updateChild(id: string, child: Partial<Child>): Promise<Child> {
    return request<Child>(`/api/children/${id}`, { method: 'PUT', body: JSON.stringify(child) });
  },
  async deleteChild(id: string): Promise<void> {
    await request<void>(`/api/children/${id}`, { method: 'DELETE' });
  },

  async getGradings(): Promise<DailyGrading[]> { return request<DailyGrading[]>('/api/gradings'); },
  async saveGrading(grading: Partial<DailyGrading>): Promise<DailyGrading> {
    return request<DailyGrading>('/api/gradings', { method: 'POST', body: JSON.stringify(grading) });
  },
  async getAttendances(): Promise<Attendance[]> { return request<Attendance[]>('/api/attendances'); },
  async saveAttendance(attendance: Partial<Attendance>): Promise<Attendance> {
    return request<Attendance>('/api/attendances', { method: 'POST', body: JSON.stringify(attendance) });
  },
  async getReports(): Promise<MonthlyReport[]> { return request<MonthlyReport[]>('/api/reports'); },
  async saveReport(report: Partial<MonthlyReport>): Promise<MonthlyReport> {
    return request<MonthlyReport>('/api/reports', { method: 'POST', body: JSON.stringify(report) });
  },
  async getDatabaseRows(table: DatabaseTable): Promise<DatabaseRow[]> {
    return request<DatabaseRow[]>(`/api/database/${table}/rows`);
  },
  async createDatabaseRow(table: DatabaseTable, values: Record<string, unknown>): Promise<DatabaseRow> {
    return request<DatabaseRow>(`/api/database/${table}/rows`, { method: 'POST', body: JSON.stringify(values) });
  },
  async updateDatabaseRow(table: DatabaseTable, id: string, values: Record<string, unknown>): Promise<DatabaseRow> {
    return request<DatabaseRow>(`/api/database/${table}/rows/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(values) });
  },
  async deleteDatabaseRow(table: DatabaseTable, id: string): Promise<void> {
    await request<void>(`/api/database/${table}/rows/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  async resetDatabase(): Promise<void> {
    await request<void>('/api/reset', { method: 'POST', body: JSON.stringify({ confirm: 'RESET' }) });
  },
  async getAiStatus(): Promise<AiStatus> {
    return request('/api/ai/status');
  },
  async chat(
    provider: 'nemotron' | 'gemini' | 'local',
    messages: Array<{ role: 'user' | 'model'; text: string }>,
    apiKey?: string,
  ): Promise<{ text: string; provider: string; fallback: boolean; fallbackReason?: AiFallbackReason }> {
    return request('/api/ai/chat', { method: 'POST', body: JSON.stringify({ provider, messages, ...(apiKey ? { api_key: apiKey } : {}) }) });
  },
};
