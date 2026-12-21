import type { LocaleId } from '@/i18n/types';
import base from './nomenclature.json?base';
import type { NomenclatureOfficial, OfficialLocaleKey } from './nomenclatureParts';

export type NomenclatureMode = 'original' | 'official';
export type { OfficialLocaleKey } from './nomenclatureParts';

export interface NomenclatureStatus {
  kind: 'available' | 'regional-fallback' | 'unavailable';
  sourceLocale: OfficialLocaleKey | 'en-GB';
  translatedLocations: number;
}

let official: NomenclatureOfficial | null = null;
let pending: Promise<void> | null = null;

export function isOfficialNomenclatureLoaded(): boolean {
  return official !== null;
}

/** Charge les traductions officielles (module à part, par `import()`) ; sans effet si déjà chargées. */
export function ensureOfficialNomenclatureLoaded(): Promise<void> {
  if (official) return Promise.resolve();
  pending ??= import('./nomenclature.json?official')
    .then((module) => {
      official = module.default;
    })
    .finally(() => {
      pending = null;
    });
  return pending;
}

function mapLocaleToOfficial(locale: LocaleId): {
  key: OfficialLocaleKey | null;
  fallback: boolean;
} {
  if (locale === 'fr-FR') return { key: 'fr-FR', fallback: false };
  if (locale === 'es-ES') return { key: 'es-ES', fallback: false };
  if (locale === 'es-419') return { key: 'es-ES', fallback: true };
  if (locale === 'pt-BR') return { key: 'pt-BR', fallback: false };
  if (locale === 'pt-PT') return { key: 'pt-BR', fallback: true };
  if (locale === 'ru-RU') return { key: 'ru-RU', fallback: false };
  return { key: null, fallback: false };
}

export function getNomenclatureStatus(locale: LocaleId): NomenclatureStatus {
  if (locale === 'en-GB' || locale === 'en-US') {
    return {
      kind: 'available',
      sourceLocale: 'en-GB',
      translatedLocations: Object.keys(base.locations).length,
    };
  }
  const { key, fallback } = mapLocaleToOfficial(locale);
  if (!key) {
    return { kind: 'unavailable', sourceLocale: 'en-GB', translatedLocations: 0 };
  }
  return {
    kind: fallback ? 'regional-fallback' : 'available',
    sourceLocale: key,
    translatedLocations: base.translatedLocations[key] ?? 0,
  };
}

const TECHNICAL_MARKER_PATTERN = /marker|marcador|marqueur|indicador|маркер/i;

function isTechnicalName(translated: string, sourceName: string): boolean {
  return translated === sourceName || TECHNICAL_MARKER_PATTERN.test(translated);
}

function ownEntry<T>(record: Readonly<Record<string, T>> | undefined, id: string): T | undefined {
  return record && Object.hasOwn(record, id) ? record[id] : undefined;
}

export function resolveLocationName(
  stringId: string,
  sourceName: string,
  mode: NomenclatureMode,
  locale: LocaleId,
): string {
  const entry = ownEntry(base.locations, stringId);
  const readable = entry?.readableEn ?? sourceName;
  if (mode === 'original') return readable;

  const { key } = mapLocaleToOfficial(locale);
  if (!key) return readable;
  const translated = ownEntry(official?.locations, stringId)?.[key];
  if (!translated) return readable;
  if (entry?.readableEn && isTechnicalName(translated, sourceName)) return entry.readableEn;
  return translated;
}

export function resolveFactionName(
  stringId: string | undefined,
  sourceName: string | undefined,
  mode: NomenclatureMode,
  locale: LocaleId,
): string | null {
  if (!stringId || !sourceName) return null;
  if (mode === 'original') return sourceName;

  const { key } = mapLocaleToOfficial(locale);
  if (!key) return sourceName;
  return ownEntry(official?.factions, stringId)?.[key] ?? sourceName;
}
