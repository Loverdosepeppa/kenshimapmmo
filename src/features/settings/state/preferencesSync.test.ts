import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearStoredPreferences,
  saveStoredLocale,
  saveStoredNomenclature,
  setPreferenceWriteFailureHandler,
  SETTINGS_STORAGE_KEYS,
} from '../model/settings';
import { startPreferencesSync, useSettingsStore } from './settingsStore';

function memoryStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    key: (index) => [...data.keys()][index] ?? null,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, String(value)),
    removeItem: (key) => void data.delete(key),
    clear: () => data.clear(),
  };
}

function storageEvent(key: string | null, storageArea: Storage | null): Event {
  return Object.assign(new Event('storage'), { key, storageArea });
}

afterEach(() => {
  setPreferenceWriteFailureHandler(null);
  vi.unstubAllGlobals();
});

describe('échec d’écriture des préférences', () => {
  it('prévient une seule fois au premier échec (quota, navigation privée)', () => {
    const failing = memoryStorage();
    failing.setItem = () => {
      throw new DOMException('plein', 'QuotaExceededError');
    };
    vi.stubGlobal('window', { localStorage: failing });
    const handler = vi.fn();
    setPreferenceWriteFailureHandler(handler);

    saveStoredLocale('en-GB');
    saveStoredNomenclature('official');

    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('ne prévient pas quand l’écriture réussit', () => {
    const storage = memoryStorage();
    vi.stubGlobal('window', { localStorage: storage });
    const handler = vi.fn();
    setPreferenceWriteFailureHandler(handler);
    saveStoredNomenclature('official');
    expect(handler).not.toHaveBeenCalled();
    expect(storage.getItem(SETTINGS_STORAGE_KEYS.nomenclature)).toBe('official');
  });
});

describe('synchronisation des préférences entre onglets', () => {
  let storage: Storage;
  let target: EventTarget;
  let stop: () => void;

  beforeEach(() => {
    storage = memoryStorage();
    target = new EventTarget();
    vi.stubGlobal('window', { localStorage: storage });
    useSettingsStore.setState({ nomenclature: 'original', dimmedLocationOpacity: 0.28 });
    stop = startPreferencesSync(target as unknown as Window);
  });

  afterEach(() => stop());

  it('reprend une préférence modifiée dans un autre onglet', () => {
    storage.setItem(SETTINGS_STORAGE_KEYS.nomenclature, 'official');
    storage.setItem(SETTINGS_STORAGE_KEYS.dimmedOpacity, '0.5');
    target.dispatchEvent(storageEvent(SETTINGS_STORAGE_KEYS.nomenclature, storage));
    expect(useSettingsStore.getState().nomenclature).toBe('official');
    expect(useSettingsStore.getState().dimmedLocationOpacity).toBe(0.28);

    target.dispatchEvent(storageEvent(SETTINGS_STORAGE_KEYS.dimmedOpacity, storage));
    expect(useSettingsStore.getState().dimmedLocationOpacity).toBe(0.5);
  });

  it('ignore les clés étrangères et les autres zones de stockage', () => {
    storage.setItem(SETTINGS_STORAGE_KEYS.nomenclature, 'official');
    target.dispatchEvent(storageEvent('autre-application', storage));
    target.dispatchEvent(storageEvent(SETTINGS_STORAGE_KEYS.nomenclature, memoryStorage()));
    expect(useSettingsStore.getState().nomenclature).toBe('original');
  });

  it('recharge tout après un effacement complet du stockage', () => {
    useSettingsStore.setState({ nomenclature: 'official' });
    target.dispatchEvent(storageEvent(null, storage));
    expect(useSettingsStore.getState().nomenclature).toBe('original');
  });
});

describe('clearStoredPreferences', () => {
  it('n’efface que les clés kenshi-map.pref.*', () => {
    const storage = memoryStorage({
      [SETTINGS_STORAGE_KEYS.theme]: 'theme-2',
      [SETTINGS_STORAGE_KEYS.shortcuts]: '{}',
      'kenshi-map.session.filters': 'garde',
      autre: 'garde',
    });
    vi.stubGlobal('window', { localStorage: storage });
    clearStoredPreferences();
    expect(storage.length).toBe(2);
    expect(storage.getItem('autre')).toBe('garde');
    expect(storage.getItem('kenshi-map.session.filters')).toBe('garde');
  });
});
