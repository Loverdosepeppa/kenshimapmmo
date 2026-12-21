import { afterEach, describe, expect, it, vi } from 'vitest';
import { detectBrowserLocale, matchLocale } from './detectLocale';
import { SUPPORTED_LOCALES } from './types';

describe('matchLocale', () => {
  it('reconnaît chaque langue prise en charge, quelle que soit la casse', () => {
    for (const { id } of SUPPORTED_LOCALES) {
      expect(matchLocale(id)).toBe(id);
      expect(matchLocale(id.toLowerCase())).toBe(id);
      expect(matchLocale(id.replace('-', '_'))).toBe(id);
    }
  });

  it('rattache le turc et ses variantes régionales à tr-TR', () => {
    for (const raw of ['tr', 'tr-TR', 'tr-tr', 'tr_TR', 'tr-CY', ' TR ']) {
      expect(matchLocale(raw), raw).toBe('tr-TR');
    }
  });

  it('rattache les variantes régionales des autres langues', () => {
    expect(matchLocale('fr-CA')).toBe('fr-FR');
    expect(matchLocale('en-AU')).toBe('en-GB');
    expect(matchLocale('en-US')).toBe('en-US');
    expect(matchLocale('es')).toBe('es-ES');
    expect(matchLocale('es-MX')).toBe('es-419');
    expect(matchLocale('pt')).toBe('pt-BR');
    expect(matchLocale('pt-PT')).toBe('pt-PT');
    expect(matchLocale('it-CH')).toBe('it-IT');
  });

  it('refuse une langue inconnue', () => {
    expect(matchLocale('de-DE')).toBeNull();
    expect(matchLocale('')).toBeNull();
  });
});

describe('detectBrowserLocale', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('retient la première langue reconnue du navigateur', () => {
    vi.stubGlobal('navigator', { languages: ['de-DE', 'tr-TR', 'en-US'], language: 'de-DE' });
    expect(detectBrowserLocale()).toBe('tr-TR');
  });

  it('utilise navigator.language sans liste de langues', () => {
    vi.stubGlobal('navigator', { languages: [], language: 'tr-CY' });
    expect(detectBrowserLocale()).toBe('tr-TR');
  });

  it('retombe sur en-GB sans langue reconnue', () => {
    vi.stubGlobal('navigator', { languages: ['de-DE', 'ja-JP'], language: 'de-DE' });
    expect(detectBrowserLocale()).toBe('en-GB');
  });
});
