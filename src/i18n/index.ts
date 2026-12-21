import { useCallback } from 'react';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import { loadedCatalog } from './catalogs';
import { formatLocalizedDateTime, formatLocalizedNumber, resolveMessage } from './format';
import { frFR, type MessageKey } from './messages/fr-FR';
import { renderText, type LocalizedText } from './text';
import type { LocaleId, MessageParams } from './types';

export { DEFAULT_LOCALE, SUPPORTED_LOCALES, type LocaleId, type MessageParams } from './types';
export type { MessageCatalog, MessageKey } from './messages/fr-FR';
export { detectBrowserLocale, matchLocale } from './detectLocale';
export { ensureLocaleLoaded, isLocaleLoaded } from './catalogs';
export { renderText, text, type LocalizedText } from './text';

/** Une langue non encore chargée retombe sur le catalogue français embarqué. */
export function translate(locale: LocaleId, key: MessageKey, params?: MessageParams): string {
  return resolveMessage(loadedCatalog(locale) ?? frFR, frFR, locale, key, params);
}

export function tCurrent(key: MessageKey, params?: MessageParams): string {
  return translate(useSettingsStore.getState().locale, key, params);
}

export function translateText(locale: LocaleId, value: LocalizedText): string {
  return renderText((key, params) => translate(locale, key, params), value);
}

export function useI18n() {
  const locale = useSettingsStore((s) => s.locale);
  const t = useCallback(
    (key: MessageKey, params?: MessageParams) => translate(locale, key, params),
    [locale],
  );
  const tx = useCallback((value: LocalizedText) => translateText(locale, value), [locale]);
  const formatDateTime = useCallback(
    (iso: string) => formatLocalizedDateTime(iso, locale),
    [locale],
  );
  const formatNumber = useCallback(
    (value: number, maxFractionDigits = 0) =>
      formatLocalizedNumber(value, locale, maxFractionDigits),
    [locale],
  );
  return { locale, t, tx, formatDateTime, formatNumber };
}
