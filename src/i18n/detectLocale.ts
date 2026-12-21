import { DEFAULT_LOCALE, SUPPORTED_LOCALES, type LocaleId } from './types';

const LOCALE_IDS = new Set<string>(SUPPORTED_LOCALES.map((l) => l.id));

export function matchLocale(raw: string): LocaleId | null {
  const cleaned = raw.trim().replace('_', '-');
  if (LOCALE_IDS.has(cleaned)) return cleaned as LocaleId;

  const lower = cleaned.toLowerCase();
  for (const entry of SUPPORTED_LOCALES) {
    if (entry.id.toLowerCase() === lower) return entry.id;
  }

  const [lang, region] = lower.split('-');
  if (!lang) return null;

  if (lang === 'fr') return 'fr-FR';
  if (lang === 'en') return region === 'us' ? 'en-US' : 'en-GB';
  if (lang === 'es') {
    if (region === 'es') return 'es-ES';
    return region ? 'es-419' : 'es-ES';
  }
  if (lang === 'pt') return region === 'pt' ? 'pt-PT' : 'pt-BR';
  if (lang === 'ru') return 'ru-RU';
  if (lang === 'uk') return 'uk-UA';
  if (lang === 'it') return 'it-IT';
  if (lang === 'tr') return 'tr-TR';

  return null;
}

export function detectBrowserLocale(): LocaleId {
  if (typeof navigator === 'undefined') return DEFAULT_LOCALE;
  const candidates = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const candidate of candidates) {
    if (!candidate) continue;
    const matched = matchLocale(candidate);
    if (matched) return matched;
  }
  return DEFAULT_LOCALE;
}
