import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import { randomInt } from 'node:crypto';
import path from 'path';
import {
  ensureSchema,
  findChild,
  findUser,
  insertChild,
  insertUser,
  listAttendances,
  listChildren,
  listGradings,
  listReports,
  listUsers,
  resetDatabase,
  updateChild,
  updateUserPin,
  upsertAttendance,
  upsertGrading,
  upsertReport,
  deleteChild,
  deleteUser,
  deleteDatabaseRow,
  findDatabaseRow,
  insertDatabaseRow,
  listDatabaseRows,
  updateDatabaseRow,
  type DatabaseRowMap,
  type DatabaseTable,
} from './src/db/index.ts';
import type { ChildRecord, DailyGradingRecord, UserRecord } from './src/db/schema.ts';
import { AuthUser, createToken, hashPin, verifyPin, verifyToken } from './src/server/auth.ts';
import { generateChatReply, getConfiguredProviders, isAIProvider, sanitizeHistory } from './src/server/ai.ts';
import {
  countConsecutivePresentWeeks,
  getNextRankInfo,
  getRankIndex,
  isRecruitFullyQualified,
  RANK_SYSTEM,
} from './src/constants/ranks.ts';
import type { Child } from './src/types.ts';

type RequestWithAuth = Request & { auth?: AuthUser };
const roles = ['Dev', 'Admin', 'Pilote', 'Co-Pilote', 'Helper'] as const;
const groups = ['Red', 'Green', 'Yellow', 'Blue'] as const;
const statuses = ['Present', 'Absent'] as const;
const reportStatuses = ['Draft', 'Submitted', 'Reviewed'] as const;
const validRanks = new Set(['Recruit', ...RANK_SYSTEM.map(rank => rank.title)]);
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 10;
const LOGIN_MAX_ATTEMPTS_PER_IP = 30;
const LOGIN_TRACKED_KEYS_LIMIT = 10_000;
const progressionRoles = ['Dev', 'Admin', 'Pilote'];
const DEFAULT_PROGRESS = {
  consecutive_weeks: 0,
  recited_astronaut_verse: false,
  recited_motto: false,
  recited_nt_books: false,
};

function publicUser(user: UserRecord): AuthUser {
  return { id: user.id, name: user.name, role: user.role, color_group: user.color_group };
}

function errorResponse(res: Response, error: unknown, message = 'Une erreur interne est survenue.') {
  console.error(error);
  res.status(500).json({ error: message });
}

function requireAuth(req: RequestWithAuth, res: Response, next: NextFunction) {
  const header = req.header('authorization');
  const token = header?.startsWith('Bearer ') ? header.slice(7) : '';
  const identity = token ? verifyToken(token) : null;
  if (!identity) {
    res.status(401).json({ error: 'Authentification requise.' });
    return;
  }
  findUser(identity.id).then((user) => {
    if (!user || user.role !== identity.role) {
      res.status(401).json({ error: 'Session invalide ou expirée.' });
      return;
    }
    req.auth = publicUser(user);
    next();
  }).catch(error => errorResponse(res, error));
}

function requireRole(...allowed: string[]) {
  return (req: RequestWithAuth, res: Response, next: NextFunction) => {
    if (!req.auth || !allowed.includes(req.auth.role)) {
      res.status(403).json({ error: 'Droits insuffisants.' });
      return;
    }

    next();
  };
}

function isGlobalUser(user?: AuthUser): boolean {
  return user?.role === 'Dev' || user?.role === 'Admin';
}

function canAccessGroup(user: AuthUser | undefined, group: string): boolean {
  return Boolean(user && (isGlobalUser(user) || user.color_group === group));
}

function pruneLoginAttempts(now: number) {
  if (loginAttempts.size < LOGIN_TRACKED_KEYS_LIMIT) return;
  for (const [key, entry] of loginAttempts) {
    if (entry.resetAt <= now) loginAttempts.delete(key);
  }
}

function attemptCount(key: string, now: number): number {
  const current = loginAttempts.get(key);
  return current && current.resetAt > now ? current.count : 0;
}

function incrementAttempt(key: string, now: number) {
  const current = loginAttempts.get(key);
  if (!current || current.resetAt <= now) loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  else current.count += 1;
}

/**
 * Limits failed PIN guesses per (IP, profile) and per IP across all profiles.
 * Successful logins are not counted, so many leaders sharing one Wi-Fi are not locked out.
 */
function isRateLimited(ip: string, userId: string): boolean {
  const now = Date.now();
  pruneLoginAttempts(now);
  return attemptCount(`ip:${ip}`, now) >= LOGIN_MAX_ATTEMPTS_PER_IP ||
    attemptCount(`user:${ip}:${userId}`, now) >= LOGIN_MAX_ATTEMPTS;
}

function recordFailedLogin(ip: string, userId: string) {
  const now = Date.now();
  incrementAttempt(`ip:${ip}`, now);
  incrementAttempt(`user:${ip}:${userId}`, now);
}

function clearLoginAttempts(ip: string, userId: string) {
  loginAttempts.delete(`user:${ip}:${userId}`);
}

/** Exposed for tests only. */
export function resetLoginRateLimits() {
  loginAttempts.clear();
}

function isRecord(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isId(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{1,120}$/.test(value);
}

function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isMonth(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

function mapChild(child: ChildRecord) {
  return {
    id: child.id,
    first_name: child.firstName,
    last_name: child.lastName,
    color_group: child.colorGroup,
    status: child.status,
    qualification_progress: child.qualificationProgress,
    current_rank: child.currentRank,
    total_accumulated_points: child.totalAccumulatedPoints,
  };
}

function mapGrading(grading: DailyGradingRecord) {
  return {
    id: grading.id,
    child_id: grading.childId,
    date: grading.date,
    recorded_by: grading.recordedBy,
    presence: grading.presence,
    punctuality: grading.punctuality,
    good_behavior: grading.goodBehavior,
    verse_of_the_day: grading.verseOfTheDay,
    bible: grading.bible,
    cleanliness: grading.cleanliness,
    scarf: grading.scarf,
    visitors_count: grading.visitorsCount,
    total_day_points: grading.totalDayPoints,
  };
}

const databaseTables: DatabaseTable[] = ['users', 'children', 'daily_gradings', 'attendances', 'monthly_reports'];
const childStatuses = ['Recruit', 'Qualified Astronaute'];
const qualificationFlags = ['recited_astronaut_verse', 'recited_motto', 'recited_nt_books'] as const;
const gradingPoints = {
  presence: 30,
  punctuality: 40,
  good_behavior: 40,
  verse_of_the_day: 40,
  bible: 50,
  cleanliness: 30,
  scarf: 20,
} as const;
const gradingFields = Object.keys(gradingPoints) as Array<keyof typeof gradingPoints>;

function isDatabaseTable(value: string): value is DatabaseTable {
  return databaseTables.includes(value as DatabaseTable);
}

function safeDatabaseUser(user: DatabaseRowMap['users']) {
  return {
    id: user.id,
    name: user.name,
    role: user.role,
    color_group: user.color_group,
    created_at: user.created_at,
  };
}

function isQualificationProgress(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && Number.isInteger(value.consecutive_weeks) &&
    value.consecutive_weeks >= 0 && value.consecutive_weeks <= 3 &&
    qualificationFlags.every(flag => typeof value[flag] === 'boolean');
}

function isValidChild(value: Record<string, any>): boolean {
  return isId(value.id) && typeof value.first_name === 'string' && value.first_name.trim().length > 0 &&
    typeof value.last_name === 'string' && value.last_name.trim().length > 0 && groups.includes(value.color_group) &&
    childStatuses.includes(value.status) && isQualificationProgress(value.qualification_progress) && validRanks.has(value.current_rank);
}

function isValidGrading(value: Record<string, any>): boolean {
  return isId(value.id) && isId(value.child_id) && isDate(value.date) &&
    gradingFields.every(field => typeof value[field] === 'boolean') && Number.isInteger(value.visitors_count) &&
    value.visitors_count >= 0 && value.visitors_count <= 100;
}

function calculateDayPoints(value: Record<string, any>): number {
  return gradingFields.reduce((total, field) => total + (value[field] ? gradingPoints[field] : 0), 0) + value.visitors_count * 25;
}

async function deriveChildPoints(childId: string): Promise<number> {
  return (await listGradings())
    .filter(grading => grading.childId === childId)
    .reduce((total, grading) => total + grading.totalDayPoints, 0);
}

/**
 * Recomputes everything derived from gradings for the given children:
 * total points, consecutive present weeks and (for recruits) qualification.
 * This runs on the server so totals never depend on what the browser sends.
 */
async function recalculateChildPoints(...childIds: string[]): Promise<void> {
  const uniqueIds = [...new Set(childIds)].filter(Boolean);
  if (uniqueIds.length === 0) return;
  const gradings = await listGradings();
  for (const childId of uniqueIds) {
    const child = await findChild(childId);
    if (!child) continue;
    const childGradings = gradings.filter(grading => grading.childId === childId);
    const totalAccumulatedPoints = childGradings.reduce((total, grading) => total + grading.totalDayPoints, 0);
    const update: Parameters<typeof updateChild>[1] = { totalAccumulatedPoints };
    if (child.status === 'Recruit') {
      const weeks = countConsecutivePresentWeeks(childGradings.filter(grading => grading.presence).map(grading => grading.date));
      const progress = { ...DEFAULT_PROGRESS, ...child.qualificationProgress, consecutive_weeks: Math.min(3, weeks) };
      update.qualificationProgress = progress;
      if (isRecruitFullyQualified(progress as Child['qualification_progress'])) {
        update.status = 'Qualified Astronaute';
        if (child.currentRank === 'Recruit') update.currentRank = 'Astronaute';
      }
    }
    await updateChild(childId, update);
  }
}

function childForRules(child: ChildRecord): Child {
  return mapChild(child) as unknown as Child;
}

/**
 * Leaders (Pilote) may only promote to the next rank once eligible.
 * Dev and Admin may correct a rank to any valid value.
 */
function canSetRank(user: AuthUser | undefined, child: ChildRecord, newRank: string): boolean {
  if (!validRanks.has(newRank)) return false;
  if (newRank === child.currentRank) return true;
  if (isGlobalUser(user)) return true;
  const info = getNextRankInfo(childForRules(child));
  return Boolean(info.nextRank && info.nextRank.title === newRank && info.isEligible) &&
    getRankIndex(newRank) === getRankIndex(child.currentRank) + 1;
}

export async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3000);
  if (process.env.NODE_ENV === 'production') {
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) {
      throw new Error('SUPABASE_URL and SUPABASE_SECRET_KEY are required in production.');
    }
    if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) {
      throw new Error('AUTH_SECRET must be at least 32 characters in production.');
    }
  }
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '128kb' }));
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  try {
    await ensureSchema();
  } catch (error) {
    console.error('Database initialization failed; health endpoint will report unavailable.', error);
    if (process.env.NODE_ENV === 'production') {
      throw error;
    }
  }

  // Public only for the PIN profile picker; it never exposes credentials.
  app.get('/api/auth/users', async (_req, res) => {
    try {
      const availableUsers = await listUsers();
      res.json(availableUsers.map(publicUser));
    } catch (error) {
      errorResponse(res, error);
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      if (!isRecord(req.body) || !isId(req.body.user_id) || typeof req.body.pin !== 'string' || !/^\d{4}$/.test(req.body.pin)) {
        res.status(400).json({ error: 'Identifiants invalides.' });
        return;
      }
      const ip = req.ip || 'unknown';
      const userId: string = req.body.user_id;
      if (isRateLimited(ip, userId)) {
        res.status(429).json({ error: 'Trop de tentatives. Réessayez dans 15 minutes.' });
        return;
      }
      const user = await findUser(userId);
      if (!user || !verifyPin(req.body.pin, user.pinCode)) {
        recordFailedLogin(ip, userId);
        res.status(401).json({ error: 'Identifiants invalides.' });
        return;
      }
      clearLoginAttempts(ip, userId);
      // Upgrade a legacy plaintext PIN only after a successful login.
      if (!user.pinCode.startsWith('scrypt$')) {
        await updateUserPin(user.id, hashPin(req.body.pin));
      }
      const safeUser = publicUser(user);
      res.json({ token: createToken(safeUser), user: safeUser });
    } catch (error) {
      errorResponse(res, error);
    }
  });

  app.get('/api/health', async (_req, res) => {
    try {
      await ensureSchema();
      res.json({ status: 'ok', database: 'connected' });
    } catch (error) {
      console.error(error);
      res.status(503).json({ status: 'error', database: 'unavailable' });
    }
  });

  app.use('/api', requireAuth);
  app.use('/api/database', requireRole('Dev'));

  // AI assistant: keys stay on the server, the browser only sends the conversation.
  app.get('/api/ai/status', (_req, res) => {
    res.json(getConfiguredProviders());
  });

  app.post('/api/ai/chat', async (req, res) => {
    try {
      const body = req.body;
      const turns = isRecord(body) ? sanitizeHistory(body.messages) : null;
      if (!isRecord(body) || !isAIProvider(body.provider) || !turns ||
          (body.api_key !== undefined && (typeof body.api_key !== 'string' || body.api_key.length > 300))) {
        res.status(400).json({ error: 'Requête IA invalide.' });
        return;
      }
      res.json(await generateChatReply(body.provider, turns, body.api_key));
    } catch (error) { errorResponse(res, error); }
  });

  app.get('/api/database/:table/rows', async (req, res) => {
    try {
      if (!isDatabaseTable(req.params.table)) {
        res.status(400).json({ error: 'Table invalide.' });
        return;
      }
      const rows = await listDatabaseRows(req.params.table);
      res.json(req.params.table === 'users'
        ? rows.map(row => safeDatabaseUser(row as DatabaseRowMap['users']))
        : rows);
    } catch (error) { errorResponse(res, error); }
  });

  app.post('/api/database/:table/rows', async (req: RequestWithAuth, res) => {
    try {
      if (!isDatabaseTable(req.params.table)) {
        res.status(400).json({ error: 'Table invalide.' });
        return;
      }
      const table = req.params.table;
      const body = req.body;
      if (!isRecord(body) || !isId(body.id)) {
        res.status(400).json({ error: 'Données invalides.' });
        return;
      }
      if (await findDatabaseRow(table, body.id)) {
        res.status(400).json({ error: 'Un enregistrement avec cet identifiant existe déjà.' });
        return;
      }

      switch (table) {
        case 'users': {
          if (typeof body.name !== 'string' || body.name.trim().length === 0 || !roles.includes(body.role) ||
              (body.color_group !== null && !groups.includes(body.color_group)) ||
              typeof body.pinCode !== 'string' || !/^\d{4}$/.test(body.pinCode)) {
            res.status(400).json({ error: 'Données utilisateur invalides.' });
            return;
          }
          const created = await insertDatabaseRow('users', {
            id: body.id,
            name: body.name.trim().slice(0, 120),
            role: body.role,
            color_group: body.role === 'Dev' || body.role === 'Admin' ? null : body.color_group,
            pin_code: hashPin(body.pinCode),
          });
          res.status(201).json(safeDatabaseUser(created));
          return;
        }
        case 'children': {
          if (!isValidChild(body)) {
            res.status(400).json({ error: 'Données enfant invalides.' });
            return;
          }
          const created = await insertDatabaseRow('children', {
            id: body.id,
            first_name: body.first_name.trim().slice(0, 80),
            last_name: body.last_name.trim().slice(0, 80),
            color_group: body.color_group,
            status: body.status,
            qualification_progress: body.qualification_progress,
            current_rank: body.current_rank,
            total_accumulated_points: await deriveChildPoints(body.id),
          });
          res.status(201).json(created);
          return;
        }
        case 'daily_gradings': {
          if (!isValidGrading(body)) {
            res.status(400).json({ error: 'Évaluation invalide.' });
            return;
          }
          const child = await findChild(body.child_id);
          if (!child) {
            res.status(404).json({ error: 'Enfant introuvable.' });
            return;
          }
          const duplicate = (await listGradings()).some(grading => grading.childId === body.child_id && grading.date === body.date);
          if (duplicate) {
            res.status(400).json({ error: 'Une évaluation existe déjà pour cet enfant et cette date.' });
            return;
          }
          const value = {
            id: body.id,
            child_id: body.child_id,
            date: body.date,
            recorded_by: req.auth?.id || '',
            presence: body.presence,
            punctuality: body.punctuality,
            good_behavior: body.good_behavior,
            verse_of_the_day: body.verse_of_the_day,
            bible: body.bible,
            cleanliness: body.cleanliness,
            scarf: body.scarf,
            visitors_count: body.visitors_count,
            total_day_points: calculateDayPoints(body),
          };
          const created = await insertDatabaseRow('daily_gradings', value);
          await recalculateChildPoints(created.child_id);
          res.status(201).json(created);
          return;
        }
        case 'attendances': {
          if (!isId(body.child_id) || !isDate(body.date) || !statuses.includes(body.status)) {
            res.status(400).json({ error: 'Présence invalide.' });
            return;
          }
          const child = await findChild(body.child_id);
          if (!child) {
            res.status(404).json({ error: 'Enfant introuvable.' });
            return;
          }
          const duplicate = (await listAttendances()).some(attendance => attendance.childId === body.child_id && attendance.date === body.date);
          if (duplicate) {
            res.status(400).json({ error: 'Une présence existe déjà pour cet enfant et cette date.' });
            return;
          }
          const created = await insertDatabaseRow('attendances', {
            id: body.id,
            child_id: body.child_id,
            date: body.date,
            status: body.status,
            recorded_by_user_id: req.auth?.id || '',
          });
          res.status(201).json(created);
          return;
        }
        case 'monthly_reports': {
          if (!groups.includes(body.color_group) || !isMonth(body.month_year) || typeof body.content !== 'string' ||
              body.content.length > 50_000 || !reportStatuses.includes(body.status)) {
            res.status(400).json({ error: 'Rapport invalide.' });
            return;
          }
          const created = await insertDatabaseRow('monthly_reports', {
            id: body.id,
            color_group: body.color_group,
            month_year: body.month_year,
            content: body.content,
            status: body.status,
          });
          res.status(201).json(created);
          return;
        }
      }
    } catch (error) { errorResponse(res, error); }
  });

  app.put('/api/database/:table/rows/:id', async (req: RequestWithAuth, res) => {
    try {
      if (!isDatabaseTable(req.params.table)) {
        res.status(400).json({ error: 'Table invalide.' });
        return;
      }
      if (!isId(req.params.id) || !isRecord(req.body) || (req.body.id !== undefined && req.body.id !== req.params.id)) {
        res.status(400).json({ error: 'Données invalides.' });
        return;
      }
      const table = req.params.table;
      const body = req.body;

      switch (table) {
        case 'users': {
          const existing = await findDatabaseRow('users', req.params.id);
          if (!existing) {
            res.status(404).json({ error: 'Utilisateur introuvable.' });
            return;
          }
          const name = body.name === undefined ? existing.name : body.name;
          const role = body.role === undefined ? existing.role : body.role;
          const requestedGroup = body.color_group === undefined ? existing.color_group : body.color_group;
          if (typeof name !== 'string' || name.trim().length === 0 || !roles.includes(role) ||
              (requestedGroup !== null && !groups.includes(requestedGroup)) ||
              (body.pinCode !== undefined && (typeof body.pinCode !== 'string' || !/^\d{4}$/.test(body.pinCode)))) {
            res.status(400).json({ error: 'Données utilisateur invalides.' });
            return;
          }
          if (req.auth?.id === req.params.id && role !== 'Dev') {
            res.status(400).json({ error: 'Vous ne pouvez pas retirer votre propre rôle Dev.' });
            return;
          }
          const updated = await updateDatabaseRow('users', req.params.id, {
            name: name.trim().slice(0, 120),
            role,
            color_group: role === 'Dev' || role === 'Admin' ? null : requestedGroup,
            ...(body.pinCode !== undefined ? { pin_code: hashPin(body.pinCode) } : {}),
          });
          if (!updated) {
            res.status(404).json({ error: 'Utilisateur introuvable.' });
            return;
          }
          res.json(safeDatabaseUser(updated));
          return;
        }
        case 'children': {
          const existing = await findDatabaseRow('children', req.params.id);
          if (!existing) {
            res.status(404).json({ error: 'Enfant introuvable.' });
            return;
          }
          if (body.qualification_progress !== undefined && !isRecord(body.qualification_progress)) {
            res.status(400).json({ error: 'Progression invalide.' });
            return;
          }
          const qualificationProgress = isRecord(body.qualification_progress)
            ? { ...existing.qualification_progress, ...body.qualification_progress }
            : existing.qualification_progress;
          const value = {
            ...existing,
            ...body,
            id: req.params.id,
            qualification_progress: qualificationProgress,
          };
          if (!isValidChild(value)) {
            res.status(400).json({ error: 'Données enfant invalides.' });
            return;
          }
          const updated = await updateDatabaseRow('children', req.params.id, {
            first_name: value.first_name.trim().slice(0, 80),
            last_name: value.last_name.trim().slice(0, 80),
            color_group: value.color_group,
            status: value.status,
            qualification_progress: value.qualification_progress,
            current_rank: value.current_rank,
            total_accumulated_points: await deriveChildPoints(req.params.id),
          });
          if (!updated) {
            res.status(404).json({ error: 'Enfant introuvable.' });
            return;
          }
          res.json(updated);
          return;
        }
        case 'daily_gradings': {
          const existing = await findDatabaseRow('daily_gradings', req.params.id);
          if (!existing) {
            res.status(404).json({ error: 'Évaluation introuvable.' });
            return;
          }
          const value = {
            ...existing,
            ...body,
            id: req.params.id,
            recorded_by: existing.recorded_by,
          };
          if (!isValidGrading(value)) {
            res.status(400).json({ error: 'Évaluation invalide.' });
            return;
          }
          const child = await findChild(value.child_id);
          if (!child) {
            res.status(404).json({ error: 'Enfant introuvable.' });
            return;
          }
          const duplicate = (await listGradings()).some(grading => grading.id !== req.params.id &&
            grading.childId === value.child_id && grading.date === value.date);
          if (duplicate) {
            res.status(400).json({ error: 'Une évaluation existe déjà pour cet enfant et cette date.' });
            return;
          }
          value.total_day_points = calculateDayPoints(value);
          const updated = await updateDatabaseRow('daily_gradings', req.params.id, value);
          if (!updated) {
            res.status(404).json({ error: 'Évaluation introuvable.' });
            return;
          }
          await recalculateChildPoints(existing.child_id, updated.child_id);
          res.json(updated);
          return;
        }
        case 'attendances': {
          const existing = await findDatabaseRow('attendances', req.params.id);
          if (!existing) {
            res.status(404).json({ error: 'Présence introuvable.' });
            return;
          }
          const value = {
            ...existing,
            ...body,
            id: req.params.id,
            recorded_by_user_id: existing.recorded_by_user_id,
          };
          if (!isId(value.child_id) || !isDate(value.date) || !(statuses as readonly string[]).includes(value.status)) {
            res.status(400).json({ error: 'Présence invalide.' });
            return;
          }
          const child = await findChild(value.child_id);
          if (!child) {
            res.status(404).json({ error: 'Enfant introuvable.' });
            return;
          }
          const duplicate = (await listAttendances()).some(attendance => attendance.id !== req.params.id &&
            attendance.childId === value.child_id && attendance.date === value.date);
          if (duplicate) {
            res.status(400).json({ error: 'Une présence existe déjà pour cet enfant et cette date.' });
            return;
          }
          const updated = await updateDatabaseRow('attendances', req.params.id, value);
          if (!updated) {
            res.status(404).json({ error: 'Présence introuvable.' });
            return;
          }
          res.json(updated);
          return;
        }
        case 'monthly_reports': {
          const existing = await findDatabaseRow('monthly_reports', req.params.id);
          if (!existing) {
            res.status(404).json({ error: 'Rapport introuvable.' });
            return;
          }
          const value = { ...existing, ...body, id: req.params.id };
          if (!(groups as readonly string[]).includes(value.color_group) || !isMonth(value.month_year) || typeof value.content !== 'string' ||
              value.content.length > 50_000 || !(reportStatuses as readonly string[]).includes(value.status)) {
            res.status(400).json({ error: 'Rapport invalide.' });
            return;
          }
          const updated = await updateDatabaseRow('monthly_reports', req.params.id, value);
          if (!updated) {
            res.status(404).json({ error: 'Rapport introuvable.' });
            return;
          }
          res.json(updated);
          return;
        }
      }
    } catch (error) { errorResponse(res, error); }
  });

  app.delete('/api/database/:table/rows/:id', async (req: RequestWithAuth, res) => {
    try {
      if (!isDatabaseTable(req.params.table)) {
        res.status(400).json({ error: 'Table invalide.' });
        return;
      }
      if (!isId(req.params.id)) {
        res.status(400).json({ error: 'Identifiant invalide.' });
        return;
      }
      if (req.params.table === 'users' && req.params.id === req.auth?.id) {
        res.status(400).json({ error: 'Vous ne pouvez pas supprimer votre propre compte.' });
        return;
      }
      const existing = await findDatabaseRow(req.params.table, req.params.id);
      if (!existing) {
        res.status(404).json({ error: 'Enregistrement introuvable.' });
        return;
      }
      const deleted = await deleteDatabaseRow(req.params.table, req.params.id);
      if (!deleted) {
        res.status(404).json({ error: 'Enregistrement introuvable.' });
        return;
      }
      if (req.params.table === 'daily_gradings') {
        await recalculateChildPoints((existing as DatabaseRowMap['daily_gradings']).child_id);
      }
      res.json({ success: true });
    } catch (error) { errorResponse(res, error); }
  });

  app.get('/api/users', async (_req, res) => {
    try {
      res.json((await listUsers()).map(publicUser));
    } catch (error) { errorResponse(res, error); }
  });

  app.post('/api/users', requireRole('Dev'), async (req: RequestWithAuth, res) => {
    try {
      const body = req.body;
      if (!isRecord(body) || !isId(body.id) || typeof body.name !== 'string' || !roles.includes(body.role) ||
          (body.color_group !== null && !groups.includes(body.color_group)) || typeof body.pinCode !== 'string' || !/^\d{4}$/.test(body.pinCode)) {
        res.status(400).json({ error: 'Données utilisateur invalides.' });
        return;
      }
      const created = await insertUser({
        id: body.id, name: body.name.trim().slice(0, 120), role: body.role,
        color_group: body.role === 'Dev' || body.role === 'Admin' ? null : body.color_group,
        pinCode: hashPin(body.pinCode),
      });
      res.status(201).json(publicUser(created));
    } catch (error) { errorResponse(res, error); }
  });

  app.put('/api/users/:id/pin', requireRole('Dev'), async (req: RequestWithAuth, res) => {
    try {
      if (!isId(req.params.id) || !isRecord(req.body) || typeof req.body.pinCode !== 'string' || !/^\d{4}$/.test(req.body.pinCode)) {
        res.status(400).json({ error: 'Le PIN doit comporter exactement 4 chiffres.' });
        return;
      }
      const updated = await updateUserPin(req.params.id, hashPin(req.body.pinCode));
      if (!updated) { res.status(404).json({ error: 'Utilisateur introuvable.' }); return; }
      res.json(publicUser(updated));
    } catch (error) { errorResponse(res, error); }
  });

  // Reset & reveal a user's PIN — generates a new random PIN, stores its hash, returns the plaintext PIN to the requesting Dev.
  // POST (not GET) because it changes data.
  app.post('/api/users/:id/pin/reset', requireRole('Dev'), async (req: RequestWithAuth, res) => {
    try {
      if (!isId(req.params.id)) {
        res.status(400).json({ error: 'Identifiant invalide.' });
        return;
      }
      const user = await findUser(req.params.id);
      if (!user) {
        res.status(404).json({ error: 'Utilisateur introuvable.' });
        return;
      }
      const newPin = randomInt(0, 10_000).toString().padStart(4, '0');
      const updated = await updateUserPin(req.params.id, hashPin(newPin));
      if (!updated) {
        res.status(404).json({ error: 'Utilisateur introuvable.' });
        return;
      }
      res.json({ pin: newPin, user: publicUser(updated) });
    } catch (error) { errorResponse(res, error); }
  });

  app.delete('/api/users/:id', requireRole('Dev'), async (req: RequestWithAuth, res) => {
    try {
      if (!isId(req.params.id) || req.params.id === req.auth?.id) { res.status(400).json({ error: 'Suppression impossible.' }); return; }
      const deleted = await deleteUser(req.params.id);
      if (!deleted) { res.status(404).json({ error: 'Utilisateur introuvable.' }); return; }
      res.json({ success: true });
    } catch (error) { errorResponse(res, error); }
  });

  app.get('/api/children', async (req: RequestWithAuth, res) => {
    try {
      const allChildren = await listChildren(isGlobalUser(req.auth) ? undefined : (req.auth?.color_group || ''));
      res.json(allChildren.map(mapChild));
    }
    catch (error) { errorResponse(res, error); }
  });

  app.post('/api/children', requireRole('Dev', 'Admin', 'Pilote', 'Co-Pilote', 'Helper'), async (req: RequestWithAuth, res) => {
    try {
      const body = req.body;
      if (!isRecord(body) || !isId(body.id) || typeof body.first_name !== 'string' || typeof body.last_name !== 'string' ||
          !groups.includes(body.color_group) || body.first_name.trim().length === 0 || body.last_name.trim().length === 0) {
        res.status(400).json({ error: 'Données enfant invalides.' }); return;
      }
      if (!canAccessGroup(req.auth, body.color_group)) {
        res.status(403).json({ error: 'Droits insuffisants.' }); return;
      }
      // Only leaders may register an already-qualified child; everyone else creates a recruit.
      const mayQualify = progressionRoles.includes(req.auth?.role || '');
      const qualified = mayQualify && body.status === 'Qualified Astronaute';
      const progress = qualified && isQualificationProgress(body.qualification_progress)
        ? body.qualification_progress
        : { ...DEFAULT_PROGRESS, ...(qualified ? { consecutive_weeks: 3, recited_astronaut_verse: true, recited_motto: true, recited_nt_books: true } : {}) };
      const created = await insertChild({
        id: body.id, firstName: body.first_name.trim().slice(0, 80), lastName: body.last_name.trim().slice(0, 80),
        colorGroup: body.color_group, status: qualified ? 'Qualified Astronaute' : 'Recruit',
        qualificationProgress: progress,
        currentRank: qualified ? 'Astronaute' : 'Recruit',
        // Points always start at 0: they are derived from gradings, never taken from the client.
        totalAccumulatedPoints: 0,
      });
      res.status(201).json(mapChild(created));
    } catch (error) { errorResponse(res, error); }
  });

  app.put('/api/children/:id', async (req: RequestWithAuth, res) => {
    try {
      if (!isId(req.params.id) || !isRecord(req.body)) { res.status(400).json({ error: 'Données invalides.' }); return; }
      const existing = await findChild(req.params.id);
      if (!existing) { res.status(404).json({ error: 'Enfant introuvable.' }); return; }
      if (!canAccessGroup(req.auth, existing.colorGroup)) { res.status(403).json({ error: 'Droits insuffisants.' }); return; }
      const body = req.body;
      const updateData: Record<string, any> = {};
      if (body.first_name !== undefined && typeof body.first_name === 'string' && body.first_name.trim()) updateData.firstName = body.first_name.trim().slice(0, 80);
      if (body.last_name !== undefined && typeof body.last_name === 'string' && body.last_name.trim()) updateData.lastName = body.last_name.trim().slice(0, 80);
      if (body.color_group !== undefined) {
        if (!groups.includes(body.color_group) || !canAccessGroup(req.auth, body.color_group)) {
          res.status(403).json({ error: 'Droits insuffisants.' }); return;
        }
        updateData.colorGroup = body.color_group;
      }
      // Status, rank and qualification are leader decisions (Pilote, Admin, Dev).
      const changesProgression = body.status !== undefined || body.current_rank !== undefined || body.qualification_progress !== undefined;
      if (changesProgression && !progressionRoles.includes(req.auth?.role || '')) {
        res.status(403).json({ error: 'Seuls les Pilotes et Administrateurs peuvent modifier le statut, le rang ou la qualification.' }); return;
      }
      if (body.status !== undefined) {
        if (!childStatuses.includes(body.status)) { res.status(400).json({ error: 'Statut invalide.' }); return; }
        updateData.status = body.status;
      }
      if (body.qualification_progress !== undefined) {
        const merged = isRecord(body.qualification_progress)
          ? { ...DEFAULT_PROGRESS, ...existing.qualificationProgress, ...body.qualification_progress }
          : null;
        if (!merged || !isQualificationProgress(merged)) { res.status(400).json({ error: 'Progression invalide.' }); return; }
        updateData.qualificationProgress = merged;
      }
      if (body.current_rank !== undefined) {
        if (typeof body.current_rank !== 'string' || !canSetRank(req.auth, existing, body.current_rank)) {
          res.status(400).json({ error: 'Promotion refusée : rang invalide ou points insuffisants.' }); return;
        }
        updateData.currentRank = body.current_rank;
      }
      // total_accumulated_points is ignored: points are always derived from persisted gradings.
      if (Object.keys(updateData).length === 0) { res.status(400).json({ error: 'Aucun champ valide à mettre à jour.' }); return; }
      const updated = await updateChild(req.params.id, {
        firstName: updateData.firstName,
        lastName: updateData.lastName,
        colorGroup: updateData.colorGroup,
        status: updateData.status,
        qualificationProgress: updateData.qualificationProgress,
        currentRank: updateData.currentRank,
      });
      if (!updated) { res.status(404).json({ error: 'Enfant introuvable.' }); return; }
      res.json(mapChild(updated));
    } catch (error) { errorResponse(res, error); }
  });

  app.delete('/api/children/:id', requireRole('Dev', 'Admin'), async (req, res) => {
    try {
      if (!isId(req.params.id)) { res.status(400).json({ error: 'Identifiant invalide.' }); return; }
      const deleted = await deleteChild(req.params.id);
      if (!deleted) { res.status(404).json({ error: 'Enfant introuvable.' }); return; }
      res.json({ success: true });
    } catch (error) { errorResponse(res, error); }
  });

  app.get('/api/gradings', async (req: RequestWithAuth, res) => {
    try {
      const all = await listGradings();
      const visibleChildIds = isGlobalUser(req.auth)
        ? null
        : new Set((await listChildren(req.auth?.color_group || '')).map(child => child.id));
      const visible = visibleChildIds ? all.filter(grading => visibleChildIds.has(grading.childId)) : all;
      res.json(visible.map(mapGrading));
    }
    catch (error) { errorResponse(res, error); }
  });

  app.post('/api/gradings', async (req: RequestWithAuth, res) => {
    try {
      const body = req.body;
      const bool = (key: string) => body[key] === undefined || typeof body[key] === 'boolean';
      if (!isRecord(body) || !isId(body.id) || !isId(body.child_id) || !isDate(body.date) || !bool('presence') || !bool('punctuality') ||
          !bool('good_behavior') || !bool('verse_of_the_day') || !bool('bible') || !bool('cleanliness') || !bool('scarf') ||
          (body.visitors_count !== undefined && (!Number.isInteger(body.visitors_count) || body.visitors_count < 0 || body.visitors_count > 100))) {
        res.status(400).json({ error: 'Évaluation invalide.' }); return;
      }
      const child = await findChild(body.child_id);
      if (!child) { res.status(404).json({ error: 'Enfant introuvable.' }); return; }
      if (!canAccessGroup(req.auth, child.colorGroup)) { res.status(403).json({ error: 'Droits insuffisants.' }); return; }
      const visitorsCount = body.visitors_count || 0;
      const totalDayPoints = (body.presence ? 30 : 0) + (body.punctuality ? 40 : 0) +
        (body.good_behavior ? 40 : 0) + (body.verse_of_the_day ? 40 : 0) +
        (body.bible ? 50 : 0) + (body.cleanliness ? 30 : 0) + (body.scarf ? 20 : 0) +
        visitorsCount * 25;
      const values = {
        id: body.id, childId: body.child_id, date: body.date, recordedBy: req.auth?.id || '',
        presence: Boolean(body.presence), punctuality: Boolean(body.punctuality), goodBehavior: Boolean(body.good_behavior),
        verseOfTheDay: Boolean(body.verse_of_the_day), bible: Boolean(body.bible), cleanliness: Boolean(body.cleanliness),
        scarf: Boolean(body.scarf), visitorsCount, totalDayPoints,
      };
      const saved = await upsertGrading(values);
      // Attendance follows the grading's presence flag, and totals/qualification are derived here.
      await upsertAttendance({
        id: `a-${saved.childId}-${saved.date}`.slice(0, 120), childId: saved.childId, date: saved.date,
        status: saved.presence ? 'Present' : 'Absent', recordedByUserId: req.auth?.id || '',
      });
      await recalculateChildPoints(saved.childId);
      res.json(mapGrading(saved));
    } catch (error) { errorResponse(res, error); }
  });

  app.get('/api/attendances', async (req: RequestWithAuth, res) => {
    try {
      const all = await listAttendances();
      const visibleChildIds = isGlobalUser(req.auth)
        ? null
        : new Set((await listChildren(req.auth?.color_group || '')).map(child => child.id));
      const visible = visibleChildIds ? all.filter(attendance => visibleChildIds.has(attendance.childId)) : all;
      res.json(visible.map(a => ({ id: a.id, child_id: a.childId, date: a.date, status: a.status, recorded_by_user_id: a.recordedByUserId })));
    } catch (error) { errorResponse(res, error); }
  });

  app.post('/api/attendances', async (req: RequestWithAuth, res) => {
    try {
      const body = req.body;
      if (!isRecord(body) || !isId(body.id) || !isId(body.child_id) || !isDate(body.date) || !statuses.includes(body.status)) {
        res.status(400).json({ error: 'Présence invalide.' }); return;
      }
      const child = await findChild(body.child_id);
      if (!child) { res.status(404).json({ error: 'Enfant introuvable.' }); return; }
      if (!canAccessGroup(req.auth, child.colorGroup)) { res.status(403).json({ error: 'Droits insuffisants.' }); return; }
      const saved = await upsertAttendance({
        id: body.id, childId: body.child_id, date: body.date, status: body.status, recordedByUserId: req.auth?.id || '',
      });
      res.json({ id: saved.id, child_id: saved.childId, date: saved.date, status: saved.status, recorded_by_user_id: saved.recordedByUserId });
    } catch (error) { errorResponse(res, error); }
  });

  app.get('/api/reports', async (req: RequestWithAuth, res) => {
    try {
      const all = await listReports(isGlobalUser(req.auth) ? undefined : (req.auth?.color_group || ''));
      res.json(all.map(r => ({ id: r.id, color_group: r.colorGroup, month_year: r.monthYear, content: r.content, status: r.status })));
    } catch (error) { errorResponse(res, error); }
  });

  app.post('/api/reports', async (req: RequestWithAuth, res) => {
    try {
      const body = req.body;
      if (!isRecord(body) || !isId(body.id) || !groups.includes(body.color_group) || !isMonth(body.month_year) ||
          typeof body.content !== 'string' || (body.status !== undefined && !reportStatuses.includes(body.status))) {
        res.status(400).json({ error: 'Rapport invalide.' }); return;
      }
      if (body.status === 'Reviewed' && !['Admin', 'Dev'].includes(req.auth?.role || '')) {
        res.status(403).json({ error: 'Seuls les administrateurs peuvent valider un rapport.' }); return;
      }
      if (!canAccessGroup(req.auth, body.color_group)) {
        res.status(403).json({ error: 'Droits insuffisants.' }); return;
      }
      // One report per group and month: reuse the existing row instead of creating duplicates.
      const existing = (await listReports(body.color_group)).find(report => report.monthYear === body.month_year);
      if (existing?.status === 'Reviewed' && !isGlobalUser(req.auth)) {
        res.status(403).json({ error: 'Ce rapport a déjà été validé et ne peut plus être modifié.' }); return;
      }
      const saved = await upsertReport({
        id: existing?.id ?? body.id, colorGroup: body.color_group, monthYear: body.month_year, content: body.content.slice(0, 50_000),
        status: body.status || 'Draft',
      });
      res.json({ id: saved.id, color_group: saved.colorGroup, month_year: saved.monthYear, content: saved.content, status: saved.status });
    } catch (error) { errorResponse(res, error); }
  });

  app.post('/api/reset', requireRole('Dev'), async (req: RequestWithAuth, res) => {
    try {
      if (!isRecord(req.body) || req.body.confirm !== 'RESET') {
        res.status(400).json({ error: 'Confirmation requise pour réinitialiser la base.' });
        return;
      }
      // The Dev running the reset is kept, so the app is never left without a login.
      await resetDatabase(req.auth!.id);
      res.json({ success: true, message: 'Base réinitialisée. Votre compte Développeur a été conservé.' });
    } catch (error) { errorResponse(res, error); }
  });

  // Unknown API routes return JSON 404 instead of the SPA's index.html.
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Route API introuvable.' });
  });

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (isRecord(error) && error.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'JSON invalide.' });
      return;
    }
    errorResponse(res, error);
  });

  if (process.env.NODE_ENV !== 'production') {
    // Loaded lazily so production (and the Vercel function) never pulls in Vite.
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => res.sendFile(path.join(distPath, 'index.html')));
  }
  if (!process.env.VERCEL) {
    app.listen(PORT, '0.0.0.0', () => console.log(`Server running on http://localhost:${PORT}`));
  }
  return app;
}

if (!process.env.VERCEL) {
  startServer().catch(error => {
    console.error('Unable to start server:', error);
    process.exitCode = 1;
  });
}
