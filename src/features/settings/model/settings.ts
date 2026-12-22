import { z } from 'zod';
import { detectBrowserLocale } from '@/i18n/detectLocale';
import { SUPPORTED_LOCALES, type LocaleId } from '@/i18n/types';
import {
  defaultShortcutsConfig,
  isWhitelistedShortcut,
  SHORTCUT_ACTIONS,
} from '@/lib/shortcuts/whitelist';
import type { ShortcutActionId, ShortcutsConfig } from '@/lib/shortcuts/types';
import {
  ACTIVE_PACK_ID,
  CATEGORY_ICON_SLOTS,
  DEFAULT_ICON_PACK_ID,
  isBuiltinIconPackId,
  isKnownIconPackId,
  type CategoryIconOverrides,
  type CustomIconPack,
} from '@/icons/iconCatalog';
import { DEFAULT_MAP_ID, isKnownMapId } from '@/map/mapCatalog';
import { isForbiddenKey } from '@/lib/forbiddenKeys';
import { ISSUE_CODES } from '@/lib/validationIssues';
import {
  DEFAULT_FONT_ID,
  emptyFontOverrides,
  FONT_CATALOG,
  FONT_ZONES,
  type FontId,
  type FontZoneOverrides,
} from '@/themes/fontCatalog';
import {
  DEFAULT_THEME_ID,
  isKnownThemeId,
  THEME_CATALOG,
  type CustomThemeInput,
} from '@/themes/themeCatalog';

export type NomenclatureMode = 'original' | 'official';

export type MarkerLabelPosition = 'top' | 'bottom' | 'hidden';

export type MarkerLabelDefaults = {
  position: MarkerLabelPosition;
  size: number;
  color: string;
  font: FontId | null;
};

export type DiplomacyColors = { war: string; ally: string; peace: string };

export const DEFAULT_DIPLOMACY_COLORS: Readonly<DiplomacyColors> = {
  war: '#d94b3d',
  ally: '#4f9d57',
  peace: '#3b82c4',
};

export const MAX_CUSTOM_THEMES = 20;
export const MAX_CUSTOM_ICON_PACKS = 20;
export const MAX_COLOR_ENTRIES = 200;
export const MAX_COLOR_KEY_LENGTH = 40;
export const MIN_DIMMED_OPACITY = 0;
export const MAX_DIMMED_OPACITY = 0.75;
export const DEFAULT_DIMMED_OPACITY = 0.28;
export const MIN_LABEL_SIZE = 10;
export const MAX_LABEL_SIZE = 24;

export const DEFAULT_MARKER_LABELS: MarkerLabelDefaults = {
  position: 'bottom',
  size: 12,
  color: '#f5f5f5',
  font: null,
};

export const DEFAULT_STATUS_COLORS: Readonly<Record<string, string>> = {
  visited: '#4f9d57',
  in_progress: '#d4a738',
  to_explore: '#3b82c4',
  abandoned: '#7a756c',
};

export const SETTINGS_STORAGE_KEYS = {
  locale: 'kenshi-map.pref.locale',
  nomenclature: 'kenshi-map.pref.nomenclature',
  theme: 'kenshi-map.pref.theme',
  map: 'kenshi-map.pref.map',
  icons: 'kenshi-map.pref.icons',
  shortcuts: 'kenshi-map.pref.shortcuts',
  fonts: 'kenshi-map.pref.fonts',
  customThemes: 'kenshi-map.pref.custom-themes',
  markerLabels: 'kenshi-map.pref.marker-labels',
  statusColors: 'kenshi-map.pref.status-colors',
  tagColors: 'kenshi-map.pref.tag-colors',
  dimmedOpacity: 'kenshi-map.pref.dimmed-opacity',
  categoryIcons: 'kenshi-map.pref.category-icons',
  customIconPacks: 'kenshi-map.pref.custom-icon-packs',
  cityLabelColor: 'kenshi-map.pref.city-label-color',
  showDiplomacyOnMap: 'kenshi-map.pref.show-diplomacy-on-map',
  diplomacyColors: 'kenshi-map.pref.diplomacy-colors',
} as const;

export const DEFAULT_CITY_LABEL_COLOR = '#d9c9a8';

const LEGACY_ICON_PACK_IDS: Readonly<Record<string, string>> = {
  'icons-1': 'icons-s1-0',
  'icons-0': 'icons-lucide',
};

const FONT_IDS = FONT_CATALOG.map((f) => f.id) as [FontId, ...FontId[]];
const fontIdSchema = z.enum(FONT_IDS);
const hexColorSchema = z
  .string()
  .regex(/^#[0-9a-f]{6}$/i)
  .transform((c) => c.toLowerCase());

const diplomacyColorsSchema = z.object({
  war: hexColorSchema.catch(DEFAULT_DIPLOMACY_COLORS.war),
  ally: hexColorSchema.catch(DEFAULT_DIPLOMACY_COLORS.ally),
  peace: hexColorSchema.catch(DEFAULT_DIPLOMACY_COLORS.peace),
});

const fontOverridesSchema = z.object({
  headings: fontIdSchema.nullable().catch(null),
  controls: fontIdSchema.nullable().catch(null),
  lists: fontIdSchema.nullable().catch(null),
  status: fontIdSchema.nullable().catch(null),
  cityLabels: fontIdSchema.nullable().catch(null),
  markerLabels: fontIdSchema.nullable().catch(null),
});

export const customThemeSchema = z.object({
  id: z
    .string()
    .min(1)
    .max(64)
    .refine((id) => !isForbiddenKey(id), { message: ISSUE_CODES.forbiddenValue }),
  name: z.string().trim().min(1).max(40),
  ink: hexColorSchema,
  inkRaised: hexColorSchema,
  inkSurface: hexColorSchema,
  sand: hexColorSchema,
  ochre: hexColorSchema,
  rust: hexColorSchema,
  ruleStrong: hexColorSchema,
  radiusPx: z.number().min(0).max(12),
  panelOpacity: z.number().min(0.65).max(1),
  defaultFont: fontIdSchema.catch(DEFAULT_FONT_ID),
});

export const markerLabelDefaultsSchema = z.object({
  position: z.enum(['top', 'bottom', 'hidden']),
  size: z.number().int().min(MIN_LABEL_SIZE).max(MAX_LABEL_SIZE),
  color: hexColorSchema,
  font: fontIdSchema.nullable().catch(null),
});

const colorMapSchema = z.record(z.string(), z.unknown());

const categoryIconOverrideSchema = z.object({
  packId: z.string().refine((id) => id === ACTIVE_PACK_ID || isBuiltinIconPackId(id)),
  key: z.enum(CATEGORY_ICON_SLOTS),
  color: hexColorSchema.optional(),
});

const slotOverridesSchema = z.record(z.string(), z.unknown()).transform((raw) => {
  const slots: CustomIconPack['slots'] = {};
  for (const slot of CATEGORY_ICON_SLOTS) {
    if (!Object.hasOwn(raw, slot)) continue;
    const parsed = categoryIconOverrideSchema.safeParse(raw[slot]);
    if (parsed.success) slots[slot] = parsed.data;
  }
  return slots;
});

export const customIconPackSchema = z.object({
  id: z
    .string()
    .min(1)
    .max(64)
    .refine((id) => !isForbiddenKey(id) && !isBuiltinIconPackId(id) && id !== ACTIVE_PACK_ID, {
      message: ISSUE_CODES.forbiddenValue,
    }),
  name: z.string().trim().min(1).max(40),
  basePackId: z.string().refine(isBuiltinIconPackId),
  slots: slotOverridesSchema,
});

export const categoryIconOverridesSchema = z.record(z.string(), z.unknown()).transform((raw) => {
  const overrides: CategoryIconOverrides = {};
  for (const slot of CATEGORY_ICON_SLOTS) {
    if (!Object.hasOwn(raw, slot)) continue;
    const parsed = categoryIconOverrideSchema.safeParse(raw[slot]);
    if (parsed.success) overrides[slot] = parsed.data;
  }
  return overrides;
});

const LOCALE_IDS = SUPPORTED_LOCALES.map((l) => l.id) as [LocaleId, ...LocaleId[]];
const localeSchema = z.enum(LOCALE_IDS);
const nomenclatureSchema = z.enum(['original', 'official']);

const shortcutsSchema = z.object({
  enabled: z.boolean(),
  bindings: z.record(z.string(), z.string().nullable()),
});

// Hors navigateur (tests, Node récent), lire le global `localStorage` émet un avertissement.
function preferenceStorage(): Storage | null {
  return typeof window !== 'undefined' ? window.localStorage : null;
}

function readRaw(key: string): string | null {
  try {
    return preferenceStorage()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

let writeFailureHandler: (() => void) | null = null;
let writeFailureReported = false;

/** Prévenu une seule fois au premier échec d'écriture (quota dépassé, navigation privée). */
export function setPreferenceWriteFailureHandler(handler: (() => void) | null): void {
  writeFailureHandler = handler;
  writeFailureReported = false;
}

function writeRaw(key: string, value: string): void {
  try {
    preferenceStorage()?.setItem(key, value);
  } catch {
    if (writeFailureReported) return;
    writeFailureReported = true;
    writeFailureHandler?.();
  }
}

export const PREFERENCE_KEY_PREFIX = 'kenshi-map.pref.';

export function isPreferenceKey(key: string | null): boolean {
  return key === null || key.startsWith(PREFERENCE_KEY_PREFIX);
}

export function isPreferenceStorage(area: Storage | null): boolean {
  return area === null || area === preferenceStorage();
}

/** N'efface que les préférences d'affichage : les données personnelles sont dans IndexedDB. */
export function clearStoredPreferences(): void {
  try {
    const storage = preferenceStorage();
    if (!storage) return;
    const keys: string[] = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key?.startsWith(PREFERENCE_KEY_PREFIX)) keys.push(key);
    }
    for (const key of keys) storage.removeItem(key);
  } catch {
    // Stockage inaccessible : rien à effacer.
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

export function loadStoredThemeId(customThemes: readonly CustomThemeInput[] = []): string {
  const raw = readRaw(SETTINGS_STORAGE_KEYS.theme);
  return raw && isKnownThemeId(raw, customThemes) ? raw : DEFAULT_THEME_ID;
}

function readJson(key: string): unknown {
  const raw = readRaw(key);
  if (raw === null) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

const BUILTIN_THEME_IDS: ReadonlySet<string> = new Set(THEME_CATALOG.map((t) => t.id));

export function parseCustomTheme(raw: unknown): CustomThemeInput | null {
  const result = customThemeSchema.safeParse(raw);
  if (!result.success || BUILTIN_THEME_IDS.has(result.data.id)) return null;
  return result.data;
}

export function loadStoredCustomThemes(): CustomThemeInput[] {
  const raw = readJson(SETTINGS_STORAGE_KEYS.customThemes);
  if (!Array.isArray(raw)) return [];
  const themes: CustomThemeInput[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    const theme = parseCustomTheme(entry);
    if (!theme || seen.has(theme.id)) continue;
    seen.add(theme.id);
    themes.push(theme);
    if (themes.length >= MAX_CUSTOM_THEMES) break;
  }
  return themes;
}

export function saveStoredCustomThemes(themes: readonly CustomThemeInput[]): void {
  writeRaw(SETTINGS_STORAGE_KEYS.customThemes, JSON.stringify(themes));
}

export function loadStoredFontOverrides(): FontZoneOverrides {
  const result = fontOverridesSchema.safeParse(readJson(SETTINGS_STORAGE_KEYS.fonts));
  if (!result.success) return emptyFontOverrides();
  const overrides = emptyFontOverrides();
  for (const zone of FONT_ZONES) overrides[zone] = result.data[zone];
  return overrides;
}

export function saveStoredFontOverrides(overrides: FontZoneOverrides): void {
  writeRaw(SETTINGS_STORAGE_KEYS.fonts, JSON.stringify(overrides));
}

export function loadStoredMarkerLabelDefaults(): MarkerLabelDefaults {
  const result = markerLabelDefaultsSchema.safeParse(readJson(SETTINGS_STORAGE_KEYS.markerLabels));
  return result.success ? result.data : { ...DEFAULT_MARKER_LABELS };
}

export function saveStoredMarkerLabelDefaults(labels: MarkerLabelDefaults): void {
  writeRaw(SETTINGS_STORAGE_KEYS.markerLabels, JSON.stringify(labels));
}

export function parseColorMap(raw: unknown): Record<string, string> {
  const parsed = colorMapSchema.safeParse(raw);
  const colors: Record<string, string> = {};
  if (!parsed.success) return colors;
  let count = 0;
  for (const [key, value] of Object.entries(parsed.data)) {
    if (count >= MAX_COLOR_ENTRIES) break;
    if (key.length === 0 || key.length > MAX_COLOR_KEY_LENGTH || isForbiddenKey(key)) continue;
    const color = hexColorSchema.safeParse(value);
    if (!color.success) continue;
    colors[key] = color.data;
    count += 1;
  }
  return colors;
}

export function loadStoredStatusColors(): Record<string, string> {
  return {
    ...DEFAULT_STATUS_COLORS,
    ...parseColorMap(readJson(SETTINGS_STORAGE_KEYS.statusColors)),
  };
}

export function saveStoredStatusColors(colors: Readonly<Record<string, string>>): void {
  writeRaw(SETTINGS_STORAGE_KEYS.statusColors, JSON.stringify(colors));
}

export function loadStoredTagColors(): Record<string, string> {
  return parseColorMap(readJson(SETTINGS_STORAGE_KEYS.tagColors));
}

export function saveStoredTagColors(colors: Readonly<Record<string, string>>): void {
  writeRaw(SETTINGS_STORAGE_KEYS.tagColors, JSON.stringify(colors));
}

export function clampDimmedOpacity(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_DIMMED_OPACITY;
  return Math.min(MAX_DIMMED_OPACITY, Math.max(MIN_DIMMED_OPACITY, value));
}

export function loadStoredDimmedOpacity(): number {
  const raw = readJson(SETTINGS_STORAGE_KEYS.dimmedOpacity);
  return typeof raw === 'number' ? clampDimmedOpacity(raw) : DEFAULT_DIMMED_OPACITY;
}

export function saveStoredDimmedOpacity(value: number): void {
  writeRaw(SETTINGS_STORAGE_KEYS.dimmedOpacity, JSON.stringify(value));
}

export function normalizeHexColor(value: string): string | null {
  const result = hexColorSchema.safeParse(value);
  return result.success ? result.data : null;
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

export function parseCustomIconPack(raw: unknown): CustomIconPack | null {
  const result = customIconPackSchema.safeParse(raw);
  return result.success ? result.data : null;
}

export function loadStoredCustomIconPacks(): CustomIconPack[] {
  const raw = readJson(SETTINGS_STORAGE_KEYS.customIconPacks);
  if (!Array.isArray(raw)) return [];
  const packs: CustomIconPack[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    const pack = parseCustomIconPack(entry);
    if (!pack || seen.has(pack.id)) continue;
    seen.add(pack.id);
    packs.push(pack);
    if (packs.length >= MAX_CUSTOM_ICON_PACKS) break;
  }
  return packs;
}

export function saveStoredCustomIconPacks(packs: readonly CustomIconPack[]): void {
  writeRaw(SETTINGS_STORAGE_KEYS.customIconPacks, JSON.stringify(packs));
}

export function loadStoredIconPackId(customPacks: readonly CustomIconPack[] = []): string {
  const raw = readRaw(SETTINGS_STORAGE_KEYS.icons);
  if (raw && isKnownIconPackId(raw, customPacks)) return raw;
  const migrated =
    raw && Object.hasOwn(LEGACY_ICON_PACK_IDS, raw) ? LEGACY_ICON_PACK_IDS[raw] : undefined;
  return migrated && isKnownIconPackId(migrated) ? migrated : DEFAULT_ICON_PACK_ID;
}

export function loadStoredCategoryIconOverrides(): CategoryIconOverrides {
  const result = categoryIconOverridesSchema.safeParse(
    readJson(SETTINGS_STORAGE_KEYS.categoryIcons),
  );
  return result.success ? result.data : {};
}

export function saveStoredCategoryIconOverrides(overrides: CategoryIconOverrides): void {
  writeRaw(SETTINGS_STORAGE_KEYS.categoryIcons, JSON.stringify(overrides));
}

export function loadStoredCityLabelColor(): string {
  const raw = readJson(SETTINGS_STORAGE_KEYS.cityLabelColor);
  const parsed = hexColorSchema.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_CITY_LABEL_COLOR;
}

export function saveStoredCityLabelColor(color: string): void {
  writeRaw(SETTINGS_STORAGE_KEYS.cityLabelColor, JSON.stringify(color));
}

export function loadStoredShowDiplomacyOnMap(): boolean {
  const raw = readJson(SETTINGS_STORAGE_KEYS.showDiplomacyOnMap);
  return typeof raw === 'boolean' ? raw : true;
}

export function saveStoredShowDiplomacyOnMap(show: boolean): void {
  writeRaw(SETTINGS_STORAGE_KEYS.showDiplomacyOnMap, JSON.stringify(show));
}

export function loadStoredDiplomacyColors(): DiplomacyColors {
  const parsed = diplomacyColorsSchema.safeParse(readJson(SETTINGS_STORAGE_KEYS.diplomacyColors));
  return parsed.success ? parsed.data : { ...DEFAULT_DIPLOMACY_COLORS };
}

export function saveStoredDiplomacyColors(colors: DiplomacyColors): void {
  writeRaw(SETTINGS_STORAGE_KEYS.diplomacyColors, JSON.stringify(colors));
}

export function saveStoredIconPackId(iconPackId: string): void {
  writeRaw(SETTINGS_STORAGE_KEYS.icons, iconPackId);
}

/**
 * Liaisons explicites de l'utilisateur d'abord, puis valeurs par défaut des actions non réglées :
 * un nouveau raccourci par défaut ne retire jamais une touche choisie par l'utilisateur.
 */
export function resolveShortcutBindings(
  stored: Readonly<Record<string, string | null>>,
): ShortcutsConfig['bindings'] {
  const defaults = defaultShortcutsConfig().bindings;
  const bindings = { ...defaults };
  const used = new Set<string>();
  const pending: ShortcutActionId[] = [];
  for (const action of SHORTCUT_ACTIONS) {
    if (!Object.hasOwn(stored, action.id)) {
      pending.push(action.id);
      continue;
    }
    const value = stored[action.id];
    if (typeof value === 'string' && isWhitelistedShortcut(value) && !used.has(value)) {
      bindings[action.id] = value;
      used.add(value);
    } else {
      bindings[action.id] = null;
    }
  }
  for (const id of pending) {
    const fallback = defaults[id];
    if (fallback && !used.has(fallback)) used.add(fallback);
    else bindings[id] = null;
  }
  return bindings;
}

export function loadStoredShortcuts(): ShortcutsConfig {
  const defaults = defaultShortcutsConfig();
  const raw = readRaw(SETTINGS_STORAGE_KEYS.shortcuts);
  if (!raw) return defaults;
  try {
    const parsed = shortcutsSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return defaults;
    return {
      enabled: parsed.data.enabled,
      bindings: resolveShortcutBindings(parsed.data.bindings),
    };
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
