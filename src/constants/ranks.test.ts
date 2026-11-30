import { describe, expect, it } from 'vitest';
import {
  calculateDailyPoints,
  countConsecutivePresentWeeks,
  getNextRankInfo,
  isRecruitFullyQualified,
  localDateString,
  RANK_SYSTEM,
  shiftDateString,
} from './ranks';
import type { Child } from '../types';

const child = (overrides: Partial<Child> = {}): Child => ({
  id: 'test-child',
  first_name: 'Test',
  last_name: 'Child',
  color_group: 'Red',
  status: 'Qualified Astronaute',
  qualification_progress: { consecutive_weeks: 3, recited_astronaut_verse: true, recited_motto: true, recited_nt_books: true },
  current_rank: 'Astronaute',
  total_accumulated_points: 0,
  ...overrides,
});

describe('official scoring', () => {
  it('returns the 250-point base maximum and visitor bonus', () => {
    expect(calculateDailyPoints({ presence: true, punctuality: true, good_behavior: true, verse_of_the_day: true, bible: true, cleanliness: true, scarf: true })).toBe(250);
    expect(calculateDailyPoints({ visitors_count: 2 })).toBe(50);
    expect(calculateDailyPoints({ visitors_count: -2 })).toBe(0);
  });
});

describe('rank progression', () => {
  it('contains the 17 promotion ranks that follow the initial recruit status', () => {
    expect(RANK_SYSTEM).toHaveLength(17);
    expect(RANK_SYSTEM[0]).toMatchObject({ title: 'Astronaute', points: 500 });
    expect(RANK_SYSTEM.at(-1)).toMatchObject({ title: 'Amiral Suprême', points: 10000 });
  });

  it('calculates eligibility for the next rank', () => {
    const result = getNextRankInfo(child({ total_accumulated_points: 500 }));
    expect(result.nextRank?.title).toBe('Apprenti');
    expect(result.isEligible).toBe(false);
    expect(result.pointsNeeded).toBe(500);
  });
});

describe('recruit qualification', () => {
  it('requires all four official conditions', () => {
    expect(isRecruitFullyQualified({ consecutive_weeks: 3, recited_astronaut_verse: true, recited_motto: true, recited_nt_books: true })).toBe(true);
    expect(isRecruitFullyQualified({ consecutive_weeks: 4, recited_astronaut_verse: true, recited_motto: true, recited_nt_books: false })).toBe(false);
  });
});

describe('attendance weeks', () => {
  it('counts consecutive calendar weeks from the most recent presence, on any meeting day', () => {
    // Sun 4 Jan, Sat 10 Jan (next Mon-Sun week), Sun 18 Jan
    expect(countConsecutivePresentWeeks(['2026-01-04', '2026-01-10', '2026-01-18'])).toBe(3);
    expect(countConsecutivePresentWeeks(['2026-01-04', '2026-01-18'])).toBe(1);
    expect(countConsecutivePresentWeeks(['2026-01-12', '2026-01-14'])).toBe(1);
    expect(countConsecutivePresentWeeks([])).toBe(0);
  });
});

describe('local dates', () => {
  it('formats the local calendar date, not the UTC one', () => {
    expect(localDateString(new Date(2026, 0, 31, 23, 30))).toBe('2026-01-31');
  });

  it('shifts dates across month and year boundaries', () => {
    expect(shiftDateString('2026-01-31', 1)).toBe('2026-02-01');
    expect(shiftDateString('2026-01-03', -7)).toBe('2025-12-27');
  });
});

describe('database rank constraint', () => {
  it('allows exactly the canonical ranks', async () => {
    const { readFileSync } = await import('node:fs');
    const sql = readFileSync(new URL('../../supabase/migrations/20261130000000_value_constraints.sql', import.meta.url), 'utf8');
    const block = sql.match(/current_rank in \(([\s\S]*?)\)\)/)?.[1] ?? '';
    const ranks = [...block.matchAll(/'((?:[^']|'')*)'/g)].map(match => match[1].replace(/''/g, "'"));
    expect(ranks).toEqual(['Recruit', ...RANK_SYSTEM.map(rank => rank.title)]);
  });
});
