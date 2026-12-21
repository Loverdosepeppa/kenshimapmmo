import { describe, expect, it } from 'vitest';
import { normalizeText } from './normalizeText';

describe('normalizeText', () => {
  it('ignore la casse, les accents et les espaces superflus', () => {
    expect(normalizeText('  Île   Œuvre ')).toBe('ile oeuvre');
  });

  it('rapproche les lettres turques de leur forme latine de base', () => {
    expect(normalizeText('Kılıç Şehri')).toBe('kilic sehri');
    expect(normalizeText('İSTASYON')).toBe('istasyon');
    expect(normalizeText('Iğdır')).toBe('igdir');
    expect(normalizeText('Gölgeli Ünye')).toBe('golgeli unye');
  });
});
