import type { LocaleId } from '@/i18n/types';
import rawNomenclature from './nomenclature.json';

export type NomenclatureMode = 'original' | 'official';

interface LocationNomEntry {
  sourceName: string;
  readableEn?: string;
  official: Partial<Record<'fr-FR' | 'es-ES' | 'pt-BR' | 'ru-RU', string>>;
}

interface FactionNomEntry {
  sourceName: string;
  official: Partial<Record<'fr-FR' | 'es-ES' | 'pt-BR' | 'ru-RU', string>>;
}

const DATA = rawNomenclature as {
  gameVersion: string;
  officialLocales: string[];
  locations: Record<string, LocationNomEntry>;
  factions: Record<string, FactionNomEntry>;
};

export type OfficialLocaleKey = 'fr-FR' | 'es-ES' | 'pt-BR' | 'ru-RU';

export interface NomenclatureStatus {
  kind: 'available' | 'regional-fallback' | 'unavailable';
  sourceLocale: OfficialLocaleKey | 'en-GB';
  translatedLocations: number;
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
      translatedLocations: Object.keys(DATA.locations).length,
    };
  }
  const { key, fallback } = mapLocaleToOfficial(locale);
  if (!key) {
    return { kind: 'unavailable', sourceLocale: 'en-GB', translatedLocations: 0 };
  }
  let count = 0;
  for (const entry of Object.values(DATA.locations)) {
    if (entry.official[key]) count += 1;
  }
  return {
    kind: fallback ? 'regional-fallback' : 'available',
    sourceLocale: key,
    translatedLocations: count,
  };
}

const TECHNICAL_MARKER_PATTERN = /marker|marcador|marqueur|indicador|маркер/i;

function isTechnicalName(translated: string, sourceName: string): boolean {
  return translated === sourceName || TECHNICAL_MARKER_PATTERN.test(translated);
}

export function resolveLocationName(
  stringId: string,
  sourceName: string,
  mode: NomenclatureMode,
  locale: LocaleId,
): string {
  const entry = DATA.locations[stringId];
  const readable = entry?.readableEn ?? sourceName;
  if (mode === 'original') return readable;

  const { key } = mapLocaleToOfficial(locale);
  if (!key) return readable;
  const translated = entry?.official[key];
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
  return DATA.factions[stringId]?.official[key] ?? sourceName;
}
