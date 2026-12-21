import { z } from 'zod';
import { detectBrowserLocale } from '@/i18n/detectLocale';
import { SUPPORTED_LOCALES, type LocaleId } from '@/i18n/types';
import {
  defaultShortcutsConfig,
  isWhitelistedShortcut,
  SHORTCUT_ACTIONS,
} from '@/lib/shortcuts/whitelist';
import type { ShortcutActionId, ShortcutsConfig } from '@/lib/shortcuts/types';
import { DEFAULT_ICON_PACK_ID, isKnownIconPackId } from '@/icons/iconCatalog';
import { DEFAULT_MAP_ID, isKnownMapId } from '@/map/mapCatalog';
import { DEFAULT_THEME_ID, isKnownThemeId } from '@/themes/themeCatalog';

export type NomenclatureMode = 'original' | 'official';

export const SETTINGS_STORAGE_KEYS = {
  locale: 'kenshi-map.pref.locale',
  nomenclature: 'kenshi-map.pref.nomenclature',
  theme: 'kenshi-map.pref.theme',
  map: 'kenshi-map.pref.map',
  icons: 'kenshi-map.pref.icons',
  shortcuts: 'kenshi-map.pref.shortcuts',
} as const;

const LOCALE_IDS = SUPPORTED_LOCALES.map((l) => l.id) as [LocaleId, ...LocaleId[]];
const localeSchema = z.enum(LOCALE_IDS);
const nomenclatureSchema = z.enum(['original', 'official']);

const shortcutsSchema = z.object({
  enabled: z.boolean(),
  bindings: z.record(z.string(), z.string().nullable()),
});

function readRaw(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function writeRaw(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  } catch {
    // Quota dépassé ou navigation privée.
  }
}

export function loadStoredLocale(): LocaleId {
  const raw = readRaw(SETTINGS_STORAGE_KEYS.locale);
  if (raw) {
    const parsed = localeSchema.safeParse(raw);
    if (parsed.success) return parsed.data;
  }
  return detectBrowserLocale();
}

export function saveStoredLocale(locale: LocaleId): void {
  writeRaw(SETTINGS_STORAGE_KEYS.locale, locale);
}

export function loadStoredNomenclature(): NomenclatureMode {
  const raw = readRaw(SETTINGS_STORAGE_KEYS.nomenclature);
  if (raw) {
    const parsed = nomenclatureSchema.safeParse(raw);
    if (parsed.success) return parsed.data;
  }
  return 'original';
}

export function saveStoredNomenclature(mode: NomenclatureMode): void {
  writeRaw(SETTINGS_STORAGE_KEYS.nomenclature, mode);
}

export function loadStoredThemeId(): string {
  const raw = readRaw(SETTINGS_STORAGE_KEYS.theme);
  return raw && isKnownThemeId(raw) ? raw : DEFAULT_THEME_ID;
}

export function saveStoredThemeId(themeId: string): void {
  writeRaw(SETTINGS_STORAGE_KEYS.theme, themeId);
}

export function loadStoredMapId(): string {
  const raw = readRaw(SETTINGS_STORAGE_KEYS.map);
  return raw && isKnownMapId(raw) ? raw : DEFAULT_MAP_ID;
}

export function saveStoredMapId(mapId: string): void {
  writeRaw(SETTINGS_STORAGE_KEYS.map, mapId);
}

export function loadStoredIconPackId(): string {
  const raw = readRaw(SETTINGS_STORAGE_KEYS.icons);
  return raw && isKnownIconPackId(raw) ? raw : DEFAULT_ICON_PACK_ID;
}

export function saveStoredIconPackId(iconPackId: string): void {
  writeRaw(SETTINGS_STORAGE_KEYS.icons, iconPackId);
}

export function loadStoredShortcuts(): ShortcutsConfig {
  const defaults = defaultShortcutsConfig();
  const raw = readRaw(SETTINGS_STORAGE_KEYS.shortcuts);
  if (!raw) return defaults;
  try {
    const parsed = shortcutsSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return defaults;
    const bindings = { ...defaults.bindings };
    const used = new Set<string>();
    for (const action of SHORTCUT_ACTIONS) {
      const value = parsed.data.bindings[action.id];
      if (value === undefined) {
        if (bindings[action.id] && !used.has(bindings[action.id]!)) {
          used.add(bindings[action.id]!);
        } else {
          bindings[action.id] = null;
        }
        continue;
      }
      if (value === null) {
        bindings[action.id] = null;
      } else if (isWhitelistedShortcut(value) && !used.has(value)) {
        bindings[action.id] = value;
        used.add(value);
      } else {
        bindings[action.id] = null;
      }
    }
    return { enabled: parsed.data.enabled, bindings };
  } catch {
    return defaults;
  }
}

export function saveStoredShortcuts(config: ShortcutsConfig): void {
  writeRaw(SETTINGS_STORAGE_KEYS.shortcuts, JSON.stringify(config));
}

export function resetOneShortcut(
  config: ShortcutsConfig,
  actionId: ShortcutActionId,
): ShortcutsConfig {
  const defaults = defaultShortcutsConfig();
  const desired = defaults.bindings[actionId];
  const nextBindings = { ...config.bindings };
  if (desired !== null) {
    for (const action of SHORTCUT_ACTIONS) {
      if (action.id !== actionId && nextBindings[action.id] === desired) {
        nextBindings[action.id] = null;
      }
    }
  }
  nextBindings[actionId] = desired;
  return { ...config, bindings: nextBindings };
}
