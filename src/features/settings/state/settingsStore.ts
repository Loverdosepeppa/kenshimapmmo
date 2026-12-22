import { create } from 'zustand';
import {
  ensureOfficialNomenclatureLoaded,
  isOfficialNomenclatureLoaded,
} from '@/data/game/nomenclature';
import { ensureLocaleLoaded, isLocaleLoaded } from '@/i18n/catalogs';
import type { LocaleId } from '@/i18n/types';
import { logDevError } from '@/lib/devLog';
import { isForbiddenKey } from '@/lib/forbiddenKeys';
import {
  defaultShortcutsConfig,
  findShortcutConflict,
  isWhitelistedShortcut,
} from '@/lib/shortcuts/whitelist';
import type { ShortcutActionId, ShortcutsConfig } from '@/lib/shortcuts/types';
import {
  DEFAULT_ICON_PACK_ID,
  isBuiltinIconPackId,
  isKnownIconPackId,
  type CategoryIconOverride,
  type CategoryIconOverrides,
  type CategoryIconSlot,
  type CustomIconPack,
} from '@/icons/iconCatalog';
import { DEFAULT_MAP_ID, isKnownMapId } from '@/map/mapCatalog';
import { refreshLabelMetrics } from '@/map/viewport/labelFlip';
import { emptyFontOverrides, type FontZoneId, type FontZoneOverrides } from '@/themes/fontCatalog';
import {
  applyThemeToDocument,
  DEFAULT_THEME_ID,
  isKnownThemeId,
  type CustomThemeInput,
} from '@/themes/themeCatalog';
import {
  clampDimmedOpacity,
  DEFAULT_CITY_LABEL_COLOR,
  DEFAULT_DIPLOMACY_COLORS,
  DEFAULT_MARKER_LABELS,
  DEFAULT_STATUS_COLORS,
  isPreferenceKey,
  isPreferenceStorage,
  loadStoredCategoryIconOverrides,
  loadStoredCityLabelColor,
  loadStoredCustomIconPacks,
  loadStoredCustomThemes,
  loadStoredDimmedOpacity,
  loadStoredDiplomacyColors,
  loadStoredFontOverrides,
  loadStoredIconPackId,
  loadStoredLocale,
  loadStoredMapId,
  loadStoredMarkerLabelDefaults,
  loadStoredNomenclature,
  loadStoredShortcuts,
  loadStoredShowDiplomacyOnMap,
  loadStoredStatusColors,
  loadStoredTagColors,
  loadStoredThemeId,
  MAX_COLOR_ENTRIES,
  MAX_COLOR_KEY_LENGTH,
  MAX_CUSTOM_ICON_PACKS,
  MAX_CUSTOM_THEMES,
  categoryIconOverridesSchema,
  markerLabelDefaultsSchema,
  normalizeHexColor,
  parseCustomIconPack,
  parseCustomTheme,
  resetOneShortcut,
  saveStoredCategoryIconOverrides,
  saveStoredCityLabelColor,
  saveStoredCustomIconPacks,
  saveStoredCustomThemes,
  saveStoredDimmedOpacity,
  saveStoredDiplomacyColors,
  saveStoredFontOverrides,
  saveStoredIconPackId,
  saveStoredLocale,
  saveStoredMapId,
  saveStoredMarkerLabelDefaults,
  saveStoredNomenclature,
  saveStoredShortcuts,
  saveStoredShowDiplomacyOnMap,
  saveStoredStatusColors,
  saveStoredTagColors,
  saveStoredThemeId,
  SETTINGS_STORAGE_KEYS,
  type DiplomacyColors,
  type MarkerLabelDefaults,
  type NomenclatureMode,
} from '../model/settings';

export interface SettingsState {
  locale: LocaleId;
  nomenclature: NomenclatureMode;
  themeId: string;
  mapId: string;
  iconPackId: string;
  categoryIconOverrides: CategoryIconOverrides;
  customIconPacks: CustomIconPack[];
  cityLabelColor: string;
  showDiplomacyOnMap: boolean;
  diplomacyColors: DiplomacyColors;
  shortcuts: ShortcutsConfig;
  fontOverrides: FontZoneOverrides;
  customThemes: CustomThemeInput[];
  markerLabelDefaults: MarkerLabelDefaults;
  statusColors: Record<string, string>;
  tagColors: Record<string, string>;
  dimmedLocationOpacity: number;
  settingsOpen: boolean;
  helpOpen: boolean;
  /** Charge le catalogue de la langue si besoin, puis l'applique. */
  setLocale(locale: LocaleId): Promise<void>;
  /** Charge les traductions officielles si besoin, puis applique le mode. */
  setNomenclature(mode: NomenclatureMode): Promise<void>;
  setThemeId(themeId: string): void;
  setMapId(mapId: string): void;
  setIconPackId(iconPackId: string): void;
  setCategoryIconOverride(slot: CategoryIconSlot, override: CategoryIconOverride | null): void;
  resetCategoryIconOverrides(): void;
  saveCustomIconPack(pack: CustomIconPack): boolean;
  deleteCustomIconPack(id: string): void;
  setCityLabelColor(color: string): void;
  resetCityLabelColor(): void;
  setShowDiplomacyOnMap(show: boolean): void;
  setDiplomacyColor(stance: keyof DiplomacyColors, color: string): boolean;
  resetDiplomacyColors(): void;
  setShortcutsEnabled(enabled: boolean): void;
  setShortcutBinding(actionId: ShortcutActionId, shortcutId: string | null): boolean;
  resetShortcutBinding(actionId: ShortcutActionId): void;
  resetAllShortcuts(): void;
  setFontOverride(zone: FontZoneId, fontId: FontZoneOverrides[FontZoneId]): void;
  resetFontOverrides(): void;
  saveCustomTheme(input: CustomThemeInput): boolean;
  deleteCustomTheme(id: string): void;
  setMarkerLabelDefaults(patch: Partial<MarkerLabelDefaults>): void;
  resetMarkerLabelDefaults(): void;
  setStatusColor(statusId: string, color: string): boolean;
  resetStatusColor(statusId: string): void;
  setTagColor(tag: string, color: string): boolean;
  removeTagColor(tag: string): void;
  setDimmedLocationOpacity(value: number): void;
  setSettingsOpen(open: boolean): void;
  setHelpOpen(open: boolean): void;
  reloadFromStorage(key: string | null): void;
}

function applyLocaleToDocument(locale: LocaleId): void {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale;
  }
}

function applyDimmedOpacity(value: number): void {
  if (typeof document !== 'undefined') {
    document.documentElement.style.setProperty('--dimmed-location-opacity', String(value));
  }
}

function applyTheming(
  themeId: string,
  customThemes: readonly CustomThemeInput[],
  fontOverrides: FontZoneOverrides,
): void {
  applyThemeToDocument(themeId, customThemes, fontOverrides);
  refreshLabelMetrics();
  if (typeof document !== 'undefined') {
    void document.fonts?.ready.then(refreshLabelMetrics, () => undefined);
  }
}

function validColorKey(key: string): boolean {
  return key.length > 0 && key.length <= MAX_COLOR_KEY_LENGTH && !isForbiddenKey(key);
}

let resourceLoadFailureHandler: (() => void) | null = null;

/** Prévient l'utilisateur quand une langue ou les noms traduits n'ont pas pu être chargés. */
export function setResourceLoadFailureHandler(handler: (() => void) | null): void {
  resourceLoadFailureHandler = handler;
}

const needsOfficialNames = (mode: NomenclatureMode) =>
  mode === 'official' && !isOfficialNomenclatureLoaded();

/**
 * Applique un choix une fois sa ressource chargée ; seul le dernier choix demandé s'applique, même si
 * un chargement plus ancien se termine après lui.
 */
function latestLoad() {
  let request = 0;
  return (ready: boolean, load: () => Promise<void>, apply: () => void): Promise<void> => {
    const current = (request += 1);
    if (ready) {
      apply();
      return Promise.resolve();
    }
    return load().then(
      () => {
        if (current === request) apply();
      },
      (error: unknown) => {
        logDevError('chargement à la demande', error);
        if (current === request) resourceLoadFailureHandler?.();
      },
    );
  };
}

const loadThenApplyLocale = latestLoad();
const loadThenApplyNomenclature = latestLoad();

export const useSettingsStore = create<SettingsState>((set, get) => {
  const initialLocale = loadStoredLocale();
  const initialCustomThemes = loadStoredCustomThemes();
  const initialTheme = loadStoredThemeId(initialCustomThemes);
  const initialFonts = loadStoredFontOverrides();
  const initialIconPacks = loadStoredCustomIconPacks();
  const initialDimmed = loadStoredDimmedOpacity();
  applyLocaleToDocument(initialLocale);
  applyTheming(initialTheme, initialCustomThemes, initialFonts);
  applyDimmedOpacity(initialDimmed);

  return {
    locale: initialLocale,
    nomenclature: loadStoredNomenclature(),
    themeId: initialTheme,
    mapId: loadStoredMapId(),
    iconPackId: loadStoredIconPackId(initialIconPacks),
    categoryIconOverrides: loadStoredCategoryIconOverrides(),
    customIconPacks: initialIconPacks,
    cityLabelColor: loadStoredCityLabelColor(),
    showDiplomacyOnMap: loadStoredShowDiplomacyOnMap(),
    diplomacyColors: loadStoredDiplomacyColors(),
    shortcuts: loadStoredShortcuts(),
    fontOverrides: initialFonts,
    customThemes: initialCustomThemes,
    markerLabelDefaults: loadStoredMarkerLabelDefaults(),
    statusColors: loadStoredStatusColors(),
    tagColors: loadStoredTagColors(),
    dimmedLocationOpacity: initialDimmed,
    settingsOpen: false,
    helpOpen: false,

    setLocale(locale) {
      return loadThenApplyLocale(
        isLocaleLoaded(locale),
        () => ensureLocaleLoaded(locale),
        () => {
          applyLocaleToDocument(locale);
          saveStoredLocale(locale);
          set({ locale });
        },
      );
    },

    setNomenclature(nomenclature) {
      return loadThenApplyNomenclature(
        !needsOfficialNames(nomenclature),
        ensureOfficialNomenclatureLoaded,
        () => {
          saveStoredNomenclature(nomenclature);
          set({ nomenclature });
        },
      );
    },

    setThemeId(themeId) {
      const { customThemes, fontOverrides } = get();
      const safeId = isKnownThemeId(themeId, customThemes) ? themeId : DEFAULT_THEME_ID;
      applyTheming(safeId, customThemes, fontOverrides);
      saveStoredThemeId(safeId);
      set({ themeId: safeId });
    },

    setMapId(mapId) {
      const safeId = isKnownMapId(mapId) ? mapId : DEFAULT_MAP_ID;
      saveStoredMapId(safeId);
      set({ mapId: safeId });
    },

    setIconPackId(iconPackId) {
      const safeId = isKnownIconPackId(iconPackId, get().customIconPacks)
        ? iconPackId
        : DEFAULT_ICON_PACK_ID;
      saveStoredIconPackId(safeId);
      set({ iconPackId: safeId });
    },

    setCategoryIconOverride(slot, override) {
      const next: CategoryIconOverrides = { ...get().categoryIconOverrides };
      if (override === null) delete next[slot];
      else next[slot] = override;
      const result = categoryIconOverridesSchema.safeParse(next);
      if (!result.success) return;
      saveStoredCategoryIconOverrides(result.data);
      set({ categoryIconOverrides: result.data });
    },

    resetCategoryIconOverrides() {
      saveStoredCategoryIconOverrides({});
      set({ categoryIconOverrides: {} });
    },

    saveCustomIconPack(input) {
      const pack = parseCustomIconPack(input);
      if (!pack || isBuiltinIconPackId(pack.id)) return false;
      const { customIconPacks } = get();
      const index = customIconPacks.findIndex((p) => p.id === pack.id);
      if (index < 0 && customIconPacks.length >= MAX_CUSTOM_ICON_PACKS) return false;
      const next =
        index < 0
          ? [...customIconPacks, pack]
          : customIconPacks.map((p, i) => (i === index ? pack : p));
      saveStoredCustomIconPacks(next);
      saveStoredIconPackId(pack.id);
      set({ customIconPacks: next, iconPackId: pack.id });
      return true;
    },

    deleteCustomIconPack(id) {
      const { customIconPacks, iconPackId } = get();
      if (!customIconPacks.some((p) => p.id === id)) return;
      const next = customIconPacks.filter((p) => p.id !== id);
      const nextPackId = iconPackId === id ? DEFAULT_ICON_PACK_ID : iconPackId;
      saveStoredCustomIconPacks(next);
      if (nextPackId !== iconPackId) saveStoredIconPackId(nextPackId);
      set({ customIconPacks: next, iconPackId: nextPackId });
    },

    setCityLabelColor(color) {
      const normalized = normalizeHexColor(color);
      if (normalized === null) return;
      saveStoredCityLabelColor(normalized);
      set({ cityLabelColor: normalized });
    },

    resetCityLabelColor() {
      saveStoredCityLabelColor(DEFAULT_CITY_LABEL_COLOR);
      set({ cityLabelColor: DEFAULT_CITY_LABEL_COLOR });
    },

    setShowDiplomacyOnMap(showDiplomacyOnMap) {
      saveStoredShowDiplomacyOnMap(showDiplomacyOnMap);
      set({ showDiplomacyOnMap });
    },

    setDiplomacyColor(stance, color) {
      const normalized = normalizeHexColor(color);
      if (normalized === null || !Object.hasOwn(DEFAULT_DIPLOMACY_COLORS, stance)) return false;
      const diplomacyColors = { ...get().diplomacyColors, [stance]: normalized };
      saveStoredDiplomacyColors(diplomacyColors);
      set({ diplomacyColors });
      return true;
    },

    resetDiplomacyColors() {
      const diplomacyColors = { ...DEFAULT_DIPLOMACY_COLORS };
      saveStoredDiplomacyColors(diplomacyColors);
      set({ diplomacyColors });
    },

    setShortcutsEnabled(enabled) {
      const next = { ...get().shortcuts, enabled };
      saveStoredShortcuts(next);
      set({ shortcuts: next });
    },

    setShortcutBinding(actionId, shortcutId) {
      if (!isWhitelistedShortcut(shortcutId)) return false;
      const current = get().shortcuts;
      if (findShortcutConflict(current.bindings, actionId, shortcutId) !== null) {
        return false;
      }
      const next: ShortcutsConfig = {
        ...current,
        bindings: { ...current.bindings, [actionId]: shortcutId },
      };
      saveStoredShortcuts(next);
      set({ shortcuts: next });
      return true;
    },

    resetShortcutBinding(actionId) {
      const next = resetOneShortcut(get().shortcuts, actionId);
      saveStoredShortcuts(next);
      set({ shortcuts: next });
    },

    resetAllShortcuts() {
      const next = defaultShortcutsConfig();
      saveStoredShortcuts(next);
      set({ shortcuts: next });
    },

    setFontOverride(zone, fontId) {
      const { themeId, customThemes, fontOverrides } = get();
      const next = { ...fontOverrides, [zone]: fontId };
      applyTheming(themeId, customThemes, next);
      saveStoredFontOverrides(next);
      set({ fontOverrides: next });
    },

    resetFontOverrides() {
      const { themeId, customThemes } = get();
      const next = emptyFontOverrides();
      applyTheming(themeId, customThemes, next);
      saveStoredFontOverrides(next);
      set({ fontOverrides: next });
    },

    saveCustomTheme(input) {
      const theme = parseCustomTheme(input);
      if (!theme) return false;
      const { themeId, customThemes, fontOverrides } = get();
      const index = customThemes.findIndex((t) => t.id === theme.id);
      if (index < 0 && customThemes.length >= MAX_CUSTOM_THEMES) return false;
      const next =
        index < 0
          ? [...customThemes, theme]
          : customThemes.map((t, i) => (i === index ? theme : t));
      applyTheming(themeId, next, fontOverrides);
      saveStoredCustomThemes(next);
      set({ customThemes: next });
      return true;
    },

    deleteCustomTheme(id) {
      const { themeId, customThemes, fontOverrides } = get();
      if (!customThemes.some((t) => t.id === id)) return;
      const next = customThemes.filter((t) => t.id !== id);
      const nextThemeId = themeId === id ? DEFAULT_THEME_ID : themeId;
      applyTheming(nextThemeId, next, fontOverrides);
      saveStoredCustomThemes(next);
      if (nextThemeId !== themeId) saveStoredThemeId(nextThemeId);
      set({ customThemes: next, themeId: nextThemeId });
    },

    setMarkerLabelDefaults(patch) {
      const result = markerLabelDefaultsSchema.safeParse({
        ...get().markerLabelDefaults,
        ...patch,
      });
      if (!result.success) return;
      saveStoredMarkerLabelDefaults(result.data);
      set({ markerLabelDefaults: result.data });
    },

    resetMarkerLabelDefaults() {
      const next = { ...DEFAULT_MARKER_LABELS };
      saveStoredMarkerLabelDefaults(next);
      set({ markerLabelDefaults: next });
    },

    setStatusColor(statusId, color) {
      const normalized = normalizeHexColor(color);
      if (normalized === null || !validColorKey(statusId)) return false;
      const current = get().statusColors;
      if (!Object.hasOwn(current, statusId) && Object.keys(current).length >= MAX_COLOR_ENTRIES) {
        return false;
      }
      const next = { ...current, [statusId]: normalized };
      saveStoredStatusColors(next);
      set({ statusColors: next });
      return true;
    },

    resetStatusColor(statusId) {
      const next = { ...get().statusColors };
      if (Object.hasOwn(DEFAULT_STATUS_COLORS, statusId))
        next[statusId] = DEFAULT_STATUS_COLORS[statusId]!;
      else delete next[statusId];
      saveStoredStatusColors(next);
      set({ statusColors: next });
    },

    setTagColor(tag, color) {
      const normalized = normalizeHexColor(color);
      if (normalized === null || !validColorKey(tag)) return false;
      const current = get().tagColors;
      if (!Object.hasOwn(current, tag) && Object.keys(current).length >= MAX_COLOR_ENTRIES) {
        return false;
      }
      const next = { ...current, [tag]: normalized };
      saveStoredTagColors(next);
      set({ tagColors: next });
      return true;
    },

    removeTagColor(tag) {
      const current = get().tagColors;
      if (!Object.hasOwn(current, tag)) return;
      const next = { ...current };
      delete next[tag];
      saveStoredTagColors(next);
      set({ tagColors: next });
    },

    setDimmedLocationOpacity(value) {
      const safe = clampDimmedOpacity(value);
      applyDimmedOpacity(safe);
      saveStoredDimmedOpacity(safe);
      set({ dimmedLocationOpacity: safe });
    },

    setSettingsOpen(settingsOpen) {
      set({ settingsOpen });
    },

    setHelpOpen(helpOpen) {
      set({ helpOpen });
    },

    reloadFromStorage(key) {
      const changed = (name: keyof typeof SETTINGS_STORAGE_KEYS) =>
        key === null || key === SETTINGS_STORAGE_KEYS[name];
      const patch: Partial<SettingsState> = {};
      if (changed('locale')) {
        const locale = loadStoredLocale();
        void loadThenApplyLocale(
          isLocaleLoaded(locale),
          () => ensureLocaleLoaded(locale),
          () => {
            applyLocaleToDocument(locale);
            set({ locale });
          },
        );
      }
      if (changed('nomenclature')) {
        const nomenclature = loadStoredNomenclature();
        void loadThenApplyNomenclature(
          !needsOfficialNames(nomenclature),
          ensureOfficialNomenclatureLoaded,
          () => set({ nomenclature }),
        );
      }
      if (changed('map')) patch.mapId = loadStoredMapId();
      if (changed('customIconPacks') || changed('icons')) {
        patch.customIconPacks = loadStoredCustomIconPacks();
        patch.iconPackId = loadStoredIconPackId(patch.customIconPacks);
      }
      if (changed('categoryIcons')) {
        patch.categoryIconOverrides = loadStoredCategoryIconOverrides();
      }
      if (changed('cityLabelColor')) patch.cityLabelColor = loadStoredCityLabelColor();
      if (changed('showDiplomacyOnMap')) patch.showDiplomacyOnMap = loadStoredShowDiplomacyOnMap();
      if (changed('diplomacyColors')) patch.diplomacyColors = loadStoredDiplomacyColors();
      if (changed('shortcuts')) patch.shortcuts = loadStoredShortcuts();
      if (changed('markerLabels')) patch.markerLabelDefaults = loadStoredMarkerLabelDefaults();
      if (changed('statusColors')) patch.statusColors = loadStoredStatusColors();
      if (changed('tagColors')) patch.tagColors = loadStoredTagColors();
      if (changed('dimmedOpacity')) {
        patch.dimmedLocationOpacity = loadStoredDimmedOpacity();
        applyDimmedOpacity(patch.dimmedLocationOpacity);
      }
      if (changed('theme') || changed('customThemes') || changed('fonts')) {
        patch.customThemes = loadStoredCustomThemes();
        patch.themeId = loadStoredThemeId(patch.customThemes);
        patch.fontOverrides = loadStoredFontOverrides();
        applyTheming(patch.themeId, patch.customThemes, patch.fontOverrides);
      }
      if (Object.keys(patch).length > 0) set(patch);
    },
  };
});

type StorageEventTarget = {
  addEventListener(type: 'storage', listener: (event: StorageEvent) => void): void;
  removeEventListener(type: 'storage', listener: (event: StorageEvent) => void): void;
};

/** Reprend les préférences modifiées dans un autre onglet (événement `storage`). */
export function startPreferencesSync(target: StorageEventTarget = window): () => void {
  const onStorage = (event: StorageEvent) => {
    if (!isPreferenceKey(event.key) || !isPreferenceStorage(event.storageArea)) return;
    useSettingsStore.getState().reloadFromStorage(event.key);
  };
  target.addEventListener('storage', onStorage);
  return () => target.removeEventListener('storage', onStorage);
}
