import { describe, expect, it } from 'vitest';
import { contrastRatio, relativeLuminance } from './color';

describe('relativeLuminance (module partagé)', () => {
  it('accepte #rrggbb avec ou sans dièse, en minuscules ou majuscules', () => {
    expect(relativeLuminance('#FFFFFF')).toBeCloseTo(1, 10);
    expect(relativeLuminance('ffffff')).toBeCloseTo(1, 10);
  });

  it('renvoie 0 pour un format non reconnu, sans NaN', () => {
    for (const value of ['#fff', 'red', '', '#12345678', 'transparent']) {
      expect(relativeLuminance(value)).toBe(0);
    }
    expect(contrastRatio('#fff', '#000000')).toBe(1);
  });
});
