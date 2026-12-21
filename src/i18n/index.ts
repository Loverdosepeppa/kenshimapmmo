import { useCallback } from 'react';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import { formatLocalizedDateTime, formatLocalizedNumber, resolveMessage } from './format';
import { enGB } from './messages/en-GB';
import { enUS } from './messages/en-US';
import { es419 } from './messages/es-419';
import { esES } from './messages/es-ES';
import { frFR, type MessageCatalog, type MessageKey } from './messages/fr-FR';
import { itIT } from './messages/it-IT';
import { ptBR } from './messages/pt-BR';
import { ptPT } from './messages/pt-PT';
import { ruRU } from './messages/ru-RU';
import { ukUA } from './messages/uk-UA';
import type { LocaleId, MessageParams } from './types';

export { DEFAULT_LOCALE, SUPPORTED_LOCALES, type LocaleId, type MessageParams } from './types';
export type { MessageCatalog, MessageKey } from './messages/fr-FR';
export { detectBrowserLocale, matchLocale } from './detectLocale';

export const MESSAGE_CATALOGS: Record<LocaleId, MessageCatalog> = {
  'fr-FR': frFR,
  'en-GB': enGB,
  'en-US': enUS,
  'es-ES': esES,
  'es-419': es419,
  'ru-RU': ruRU,
  'uk-UA': ukUA,
  'it-IT': itIT,
  'pt-PT': ptPT,
  'pt-BR': ptBR,
};

export function translate(locale: LocaleId, key: MessageKey, params?: MessageParams): string {
  return resolveMessage(MESSAGE_CATALOGS[locale] ?? frFR, frFR, locale, key, params);
}

export function tCurrent(key: MessageKey, params?: MessageParams): string {
  return translate(useSettingsStore.getState().locale, key, params);
}

export function useI18n() {
  const locale = useSettingsStore((s) => s.locale);
  const t = useCallback(
    (key: MessageKey, params?: MessageParams) => translate(locale, key, params),
    [locale],
  );
  const formatDateTime = useCallback(
    (iso: string) => formatLocalizedDateTime(iso, locale),
    [locale],
  );
  const formatNumber = useCallback(
    (value: number, maxFractionDigits = 0) =>
      formatLocalizedNumber(value, locale, maxFractionDigits),
    [locale],
  );
  return { locale, t, formatDateTime, formatNumber };
}
