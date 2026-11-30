import { describe, expect, it } from 'vitest';
import { getInitials, pluralize } from './utils';

describe('getInitials', () => {
  it('ignores punctuation such as parentheses', () => {
    expect(getInitials('Justin (Dev)')).toBe('JD');
    expect(getInitials('Sarah (Pilote)')).toBe('SP');
  });

  it('uses the first and last words', () => {
    expect(getInitials('Rodia J Chavannes')).toBe('RC');
    expect(getInitials('Test User Co-Pilote')).toBe('TC');
  });

  it('handles accents, single names and empty values', () => {
    expect(getInitials('élodie martin')).toBe('ÉM');
    expect(getInitials('Léa')).toBe('L');
    expect(getInitials('  ')).toBe('?');
    expect(getInitials(undefined)).toBe('?');
  });
});

describe('pluralize', () => {
  it('uses the singular for 0 and 1, as in French', () => {
    expect(pluralize(0, 'recrue')).toBe('0 recrue');
    expect(pluralize(1, 'profil')).toBe('1 profil');
    expect(pluralize(3, 'profil')).toBe('3 profils');
  });

  it('accepts an irregular plural', () => {
    expect(pluralize(1, 'enregistrement affiché', 'enregistrements affichés')).toBe('1 enregistrement affiché');
    expect(pluralize(2, 'enregistrement affiché', 'enregistrements affichés')).toBe('2 enregistrements affichés');
  });
});
