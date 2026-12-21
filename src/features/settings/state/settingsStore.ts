import { create } from 'zustand';
import type { LocaleId } from '@/i18n/types';
import {
  defaultShortcutsConfig,
  findShortcutConflict,
  isWhitelistedShortcut,
} from '@/lib/shortcuts/whitelist';
import type { ShortcutActionId, ShortcutsConfig } from '@/lib/shortcuts/types';
import { DEFAULT_ICON_PACK_ID, isKnownIconPackId } from '@/icons/iconCatalog';
import { DEFAULT_MAP_ID, isKnownMapId } from '@/map/mapCatalog';
import { applyThemeToDocument, DEFAULT_THEME_ID, isKnownThemeId } from '@/themes/themeCatalog';
import {
  loadStoredIconPackId,
  loadStoredLocale,
  loadStoredMapId,
  loadStoredNomenclature,
  loadStoredShortcuts,
  loadStoredThemeId,
  resetOneShortcut,
  saveStoredIconPackId,
  saveStoredLocale,
  saveStoredMapId,
  saveStoredNomenclature,
  saveStoredShortcuts,
  saveStoredThemeId,
  type NomenclatureMode,
} from '../model/settings';

export interface SettingsState {
  locale: LocaleId;
  nomenclature: NomenclatureMode;
  themeId: string;
  mapId: string;
  iconPackId: string;
  shortcuts: ShortcutsConfig;
  settingsOpen: boolean;
  setLocale(locale: LocaleId): void;
  setNomenclature(mode: NomenclatureMode): void;
  setThemeId(themeId: string): void;
  setMapId(mapId: string): void;
  setIconPackId(iconPackId: string): void;
  setShortcutsEnabled(enabled: boolean): void;
  setShortcutBinding(actionId: ShortcutActionId, shortcutId: string | null): boolean;
  resetShortcutBinding(actionId: ShortcutActionId): void;
  resetAllShortcuts(): void;
  setSettingsOpen(open: boolean): void;
}

function applyLocaleToDocument(locale: LocaleId): void {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale;
  }
}

export const useSettingsStore = create<SettingsState>((set, get) => {
  const initialLocale = loadStoredLocale();
  const initialTheme = loadStoredThemeId();
  applyLocaleToDocument(initialLocale);
  applyThemeToDocument(initialTheme);

  return {
    locale: initialLocale,
    nomenclature: loadStoredNomenclature(),
    themeId: initialTheme,
    mapId: loadStoredMapId(),
    iconPackId: loadStoredIconPackId(),
    shortcuts: loadStoredShortcuts(),
    settingsOpen: false,

    setLocale(locale) {
      applyLocaleToDocument(locale);
      saveStoredLocale(locale);
      set({ locale });
    },

    setNomenclature(nomenclature) {
      saveStoredNomenclature(nomenclature);
      set({ nomenclature });
    },

    setThemeId(themeId) {
      const safeId = isKnownThemeId(themeId) ? themeId : DEFAULT_THEME_ID;
      applyThemeToDocument(safeId);
      saveStoredThemeId(safeId);
      set({ themeId: safeId });
    },

    setMapId(mapId) {
      const safeId = isKnownMapId(mapId) ? mapId : DEFAULT_MAP_ID;
      saveStoredMapId(safeId);
      set({ mapId: safeId });
    },

    setIconPackId(iconPackId) {
      const safeId = isKnownIconPackId(iconPackId) ? iconPackId : DEFAULT_ICON_PACK_ID;
      saveStoredIconPackId(safeId);
      set({ iconPackId: safeId });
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

    setSettingsOpen(settingsOpen) {
      set({ settingsOpen });
    },
  };
});
