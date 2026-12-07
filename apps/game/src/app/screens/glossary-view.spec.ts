import { describe, expect, it } from 'vitest';
import { fold } from './glossary-view';

describe('glossary search', () => {
  it('folds diacritics and case so "otreseny" finds "Otřesený"', () => {
    expect(fold('Otřesený')).toBe('otreseny');
    expect(fold('ŽLUŤOUČKÝ kůň')).toContain('zlutoucky kun');
  });
});
