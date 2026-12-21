export const SUPPORTED_LOCALES = [
  { id: 'fr-FR', nativeName: 'Français (France)', region: 'FR', language: 'fr' },
  { id: 'en-GB', nativeName: 'English (UK)', region: 'GB', language: 'en' },
  { id: 'en-US', nativeName: 'English (US)', region: 'US', language: 'en' },
  { id: 'es-ES', nativeName: 'Español (España)', region: 'ES', language: 'es' },
  { id: 'es-419', nativeName: 'Español (Latinoamérica)', region: '419', language: 'es' },
  { id: 'ru-RU', nativeName: 'Русский', region: 'RU', language: 'ru' },
  { id: 'uk-UA', nativeName: 'Українська', region: 'UA', language: 'uk' },
  { id: 'it-IT', nativeName: 'Italiano', region: 'IT', language: 'it' },
  { id: 'pt-PT', nativeName: 'Português (Portugal)', region: 'PT', language: 'pt' },
  { id: 'pt-BR', nativeName: 'Português (Brasil)', region: 'BR', language: 'pt' },
  { id: 'tr-TR', nativeName: 'Türkçe', region: 'TR', language: 'tr' },
] as const;

export type LocaleId = (typeof SUPPORTED_LOCALES)[number]['id'];

export const DEFAULT_LOCALE: LocaleId = 'en-GB';

export type PluralForms = {
  zero?: string;
  one?: string;
  two?: string;
  few?: string;
  many?: string;
  other: string;
};

export type MessageValue = string | PluralForms;
export type MessageParams = Record<string, string | number>;
