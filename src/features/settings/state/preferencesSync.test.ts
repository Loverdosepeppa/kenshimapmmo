import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearStoredPreferences,
  saveStoredLocale,
  saveStoredNomenclature,
  setPreferenceWriteFailureHandler,
  SETTINGS_STORAGE_KEYS,
} from '../model/settings';
import { isOfficialNomenclatureLoaded } from '@/data/game/nomenclature';
import { isLocaleLoaded, tCurrent } from '@/i18n';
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

  it('reprend une préférence modifiée dans un autre onglet', async () => {
    storage.setItem(SETTINGS_STORAGE_KEYS.nomenclature, 'official');
    storage.setItem(SETTINGS_STORAGE_KEYS.dimmedOpacity, '0.5');
    target.dispatchEvent(storageEvent(SETTINGS_STORAGE_KEYS.nomenclature, storage));
    // Les noms traduits sont un module chargé à la demande : le mode s'applique une fois chargé.
    await vi.waitFor(() => expect(useSettingsStore.getState().nomenclature).toBe('official'));
    expect(isOfficialNomenclatureLoaded()).toBe(true);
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

  it('synchronise la visibilité et les couleurs de diplomatie en validant chaque couleur', () => {
    storage.setItem('kenshi-map.pref.show-diplomacy-on-map', 'true');
    storage.setItem('kenshi-map.pref.diplomacy-colors', '{"war":"#AABBCC","ally":"red"}');
    target.dispatchEvent(storageEvent('kenshi-map.pref.show-diplomacy-on-map', storage));
    target.dispatchEvent(storageEvent('kenshi-map.pref.diplomacy-colors', storage));
    expect(useSettingsStore.getState()).toMatchObject({
      showDiplomacyOnMap: true,
      diplomacyColors: { war: '#aabbcc', ally: '#4f9d57', peace: '#3b82c4' },
    });
  });

  it('charge la langue choisie dans un autre onglet avant de l’appliquer', async () => {
    useSettingsStore.setState({ locale: 'fr-FR' });
    storage.setItem(SETTINGS_STORAGE_KEYS.locale, 'uk-UA');
    target.dispatchEvent(storageEvent(SETTINGS_STORAGE_KEYS.locale, storage));
    await vi.waitFor(() => expect(useSettingsStore.getState().locale).toBe('uk-UA'));
    expect(isLocaleLoaded('uk-UA')).toBe(true);
  });
});

describe('changement de langue et de noms Kenshi', () => {
  beforeEach(() => {
    vi.stubGlobal('window', { localStorage: memoryStorage() });
  });

  it('n’applique la langue qu’une fois son catalogue chargé', async () => {
    useSettingsStore.setState({ locale: 'fr-FR' });
    const pending = useSettingsStore.getState().setLocale('it-IT');
    await pending;
    expect(isLocaleLoaded('it-IT')).toBe(true);
    expect(useSettingsStore.getState().locale).toBe('it-IT');
    expect(tCurrent('app.cancel')).toBe('Annulla');
  });

  it('garde le dernier choix quand deux chargements se croisent', async () => {
    useSettingsStore.setState({ locale: 'fr-FR' });
    const { setLocale } = useSettingsStore.getState();
    await Promise.all([setLocale('es-419'), setLocale('pt-BR')]);
    expect(useSettingsStore.getState().locale).toBe('pt-BR');
  });

  it('charge les traductions officielles avant d’activer le mode « noms traduits »', async () => {
    useSettingsStore.setState({ nomenclature: 'original' });
    await useSettingsStore.getState().setNomenclature('official');
    expect(isOfficialNomenclatureLoaded()).toBe(true);
    expect(useSettingsStore.getState().nomenclature).toBe('official');
    await useSettingsStore.getState().setNomenclature('original');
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
