import type { LocaleId, MessageParams, MessageValue } from './types';
import type { MessageCatalog, MessageKey } from './messages/fr-FR';

const pluralRulesCache = new Map<LocaleId, Intl.PluralRules>();

function getPluralRules(locale: LocaleId): Intl.PluralRules {
  let rules = pluralRulesCache.get(locale);
  if (!rules) {
    rules = new Intl.PluralRules(locale);
    pluralRulesCache.set(locale, rules);
  }
  return rules;
}

export function interpolate(template: string, params?: MessageParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = params[key];
    return value === undefined ? match : String(value);
  });
}

export function resolveMessage(
  catalog: MessageCatalog,
  fallback: MessageCatalog,
  locale: LocaleId,
  key: MessageKey,
  params?: MessageParams,
): string {
  const raw: MessageValue | undefined = catalog[key] ?? fallback[key];
  if (raw === undefined) return key;
  if (typeof raw === 'string') return interpolate(raw, params);

  const selector = params?.total ?? params?.count;
  const count = typeof selector === 'number' ? selector : Number(selector ?? 0);
  if (count === 0 && raw.zero !== undefined) return interpolate(raw.zero, params);
  const category = getPluralRules(locale).select(count);
  const template = raw[category] ?? raw.other;
  return interpolate(template, params);
}

export function formatLocalizedDateTime(iso: string, locale: LocaleId): string {
  const timestamp = Date.parse(iso);
  if (Number.isNaN(timestamp)) return iso;
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(timestamp);
}

export function formatLocalizedNumber(
  value: number,
  locale: LocaleId,
  maxFractionDigits = 0,
): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: maxFractionDigits }).format(value);
}
