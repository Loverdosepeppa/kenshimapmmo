import { describe, expect, it } from 'vitest';
import { isLocaleLoaded, loadCatalog } from './catalogs';
import { interpolate, resolveMessage } from './format';
import { translate, translateText } from './index';
import { text } from './text';
import { enGB } from './messages/en-GB';
import { enUS } from './messages/en-US';
import { es419 } from './messages/es-419';
import { esES } from './messages/es-ES';
import { frFR, type MessageCatalog, type MessageKey } from './messages/fr-FR';
import { itIT } from './messages/it-IT';
import { ptBR } from './messages/pt-BR';
import { ptPT } from './messages/pt-PT';
import { ruRU } from './messages/ru-RU';
import { trTR } from './messages/tr-TR';
import { ukUA } from './messages/uk-UA';
import { DEFAULT_LOCALE, SUPPORTED_LOCALES, type LocaleId, type MessageValue } from './types';

const CATALOGS: Record<LocaleId, MessageCatalog> = {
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
  'tr-TR': trTR,
};

const LOCALE_IDS = SUPPORTED_LOCALES.map((l) => l.id);
const OTHER_LOCALES = LOCALE_IDS.filter((id) => id !== 'fr-FR');
const REFERENCE_KEYS = Object.keys(frFR).sort();
const PLACEHOLDER = /\{(\w+)\}/g;

function valueOf(catalog: MessageCatalog, key: string): MessageValue {
  return (catalog as Record<string, MessageValue>)[key] as MessageValue;
}

function placeholders(text: string): string[] {
  return [...text.matchAll(PLACEHOLDER)].map((m) => m[1] as string);
}

function templates(value: MessageValue): string[] {
  return typeof value === 'string' ? [value] : Object.values(value);
}

function placeholdersOf(value: MessageValue): Set<string> {
  return new Set(templates(value).flatMap(placeholders));
}

function isPlural(value: MessageValue): value is Exclude<MessageValue, string> {
  return typeof value !== 'string';
}

describe('catalogues de langues', () => {
  it('déclarent onze langues, avec fr-FR comme référence', () => {
    expect(LOCALE_IDS).toHaveLength(11);
    expect(new Set(LOCALE_IDS).size).toBe(11);
    expect(Object.keys(CATALOGS).sort()).toEqual([...LOCALE_IDS].sort());
    expect(DEFAULT_LOCALE).toBe('en-GB');
  });

  it('ont une liste de clés non vide et sans doublon', () => {
    expect(REFERENCE_KEYS.length).toBeGreaterThan(300);
    expect(new Set(REFERENCE_KEYS).size).toBe(REFERENCE_KEYS.length);
  });

  describe.each(OTHER_LOCALES)('%s', (locale) => {
    const catalog = CATALOGS[locale];

    it('a exactement les mêmes clés que fr-FR', () => {
      const keys = Object.keys(catalog).sort();
      const missing = REFERENCE_KEYS.filter((k) => !keys.includes(k));
      const extra = keys.filter((k) => !REFERENCE_KEYS.includes(k));
      expect({ missing, extra }).toEqual({ missing: [], extra: [] });
    });

    it('n’a aucune traduction vide', () => {
      const empty = REFERENCE_KEYS.filter((key) =>
        templates(valueOf(catalog, key)).some((text) => text.trim() === ''),
      );
      expect(empty).toEqual([]);
    });

    it('utilise les mêmes paramètres {param} que fr-FR pour chaque clé', () => {
      const mismatches = REFERENCE_KEYS.flatMap((key) => {
        const expected = [...placeholdersOf(valueOf(frFR, key))].sort();
        const actual = [...placeholdersOf(valueOf(catalog, key))].sort();
        return JSON.stringify(expected) === JSON.stringify(actual)
          ? []
          : [`${key}: attendu ${expected.join(',')} / reçu ${actual.join(',')}`];
      });
      expect(mismatches).toEqual([]);
    });

    it('garde la même forme (texte ou pluriel) que fr-FR pour chaque clé', () => {
      const mismatches = REFERENCE_KEYS.filter(
        (key) => isPlural(valueOf(frFR, key)) !== isPlural(valueOf(catalog, key)),
      );
      expect(mismatches).toEqual([]);
    });

    it('déclare des pluriels valides pour la langue, avec la forme « other »', () => {
      const categories = new Set([
        'zero',
        ...new Intl.PluralRules(locale).resolvedOptions().pluralCategories,
      ]);
      const invalid = REFERENCE_KEYS.flatMap((key) => {
        const value = valueOf(catalog, key);
        if (!isPlural(value)) return [];
        const unknown = Object.keys(value).filter((form) => !categories.has(form));
        const problems = unknown.map((form) => `${key}.${form}`);
        return typeof value.other === 'string' && value.other !== ''
          ? problems
          : [...problems, `${key}.other`];
      });
      expect(invalid).toEqual([]);
    });

    it('déclare au moins les formes plurielles de fr-FR, et few/many pour les langues slaves', () => {
      const slavic = ['ru-RU', 'uk-UA'].includes(locale);
      const incomplete = REFERENCE_KEYS.flatMap((key) => {
        const reference = valueOf(frFR, key);
        const value = valueOf(catalog, key);
        if (!isPlural(reference) || !isPlural(value)) return [];
        const required = new Set([...Object.keys(reference), ...(slavic ? ['few', 'many'] : [])]);
        return [...required].filter((form) => !(form in value)).map((form) => `${key}.${form}`);
      });
      expect(incomplete).toEqual([]);
    });
  });

  describe('fr-FR', () => {
    it('déclare des pluriels valides avec la forme « other »', () => {
      for (const key of REFERENCE_KEYS) {
        const value = valueOf(frFR, key);
        if (isPlural(value)) expect(value.other, key).toEqual(expect.any(String));
      }
    });

    it('n’a aucune traduction vide', () => {
      const empty = REFERENCE_KEYS.filter((key) =>
        templates(valueOf(frFR, key)).some((text) => text.trim() === ''),
      );
      expect(empty).toEqual([]);
    });
  });
});

describe('interpolate', () => {
  it('remplace les paramètres connus et laisse les inconnus', () => {
    expect(interpolate('{a} et {b}', { a: 1, b: 'deux' })).toBe('1 et deux');
    expect(interpolate('{a} et {b}', { a: 1 })).toBe('1 et {b}');
  });

  it('remplace chaque occurrence', () => {
    expect(interpolate('{n}-{n}', { n: 7 })).toBe('7-7');
  });

  it('rend le texte tel quel sans paramètres', () => {
    expect(interpolate('Bonjour {nom}')).toBe('Bonjour {nom}');
  });

  it('n’interprète pas le HTML ni les motifs spéciaux de remplacement', () => {
    expect(interpolate('{x}', { x: '<b>$&</b>' })).toBe('<b>$&</b>');
  });
});

describe('resolveMessage', () => {
  const fallback = {
    'a.text': 'Texte {n}',
    'a.plural': { one: '{count} chose', other: '{count} choses' },
    'a.zero': { zero: 'Aucune', one: 'Une', other: '{count} choses' },
    'a.only': 'Seulement ici',
  } as unknown as MessageCatalog;
  const catalog = { 'a.text': 'Text {n}' } as unknown as MessageCatalog;
  const resolve = (key: string, params?: Record<string, string | number>, c = catalog) =>
    resolveMessage(c, fallback, 'en-GB', key as MessageKey, params);

  it('utilise le catalogue puis retombe sur le texte de secours', () => {
    expect(resolve('a.text', { n: 3 })).toBe('Text 3');
    expect(resolve('a.only')).toBe('Seulement ici');
  });

  it('choisit la forme plurielle selon count', () => {
    expect(resolve('a.plural', { count: 1 })).toBe('1 chose');
    expect(resolve('a.plural', { count: 5 })).toBe('5 choses');
    expect(resolve('a.plural', { count: 0 })).toBe('0 choses');
  });

  it('préfère total à count et gère la forme « zero »', () => {
    expect(resolve('a.zero', { count: 5, total: 1 })).toBe('Une');
    expect(resolve('a.zero', { count: 0 })).toBe('Aucune');
    expect(resolve('a.zero', { total: 0, count: 9 })).toBe('Aucune');
  });

  it('applique les règles plurielles de la langue', () => {
    const ru = {
      k: {
        one: '{count} штука',
        few: '{count} штуки',
        many: '{count} штук',
        other: '{count} штуки',
      },
    } as unknown as MessageCatalog;
    const one = (n: number) => resolveMessage(ru, ru, 'ru-RU', 'k' as MessageKey, { count: n });
    expect(one(1)).toBe('1 штука');
    expect(one(3)).toBe('3 штуки');
    expect(one(5)).toBe('5 штук');
    expect(one(21)).toBe('21 штука');
  });
});

describe('chargement des catalogues à la demande', () => {
  it('n’embarque que le français, puis charge chaque langue une seule fois', async () => {
    expect(isLocaleLoaded('fr-FR')).toBe(true);
    expect(translate('uk-UA', 'app.cancel')).toBe(
      isLocaleLoaded('uk-UA') ? ukUA['app.cancel'] : frFR['app.cancel'],
    );
    const [first, second] = await Promise.all([loadCatalog('uk-UA'), loadCatalog('uk-UA')]);
    expect(first).toBe(ukUA);
    expect(second).toBe(first);
    expect(isLocaleLoaded('uk-UA')).toBe(true);
    expect(translate('uk-UA', 'app.cancel')).toBe(ukUA['app.cancel']);
  });

  it('charge chaque langue prise en charge', async () => {
    for (const id of LOCALE_IDS) expect(await loadCatalog(id)).toBe(CATALOGS[id]);
  });

  it('refuse une langue inconnue', async () => {
    await expect(loadCatalog('xx-XX' as LocaleId)).rejects.toThrow(RangeError);
  });

  it('rend un texte localisé imbriqué dans la langue demandée', async () => {
    await loadCatalog('en-GB');
    const value = text('status.rejectedReason', { id: text('status.noId'), reason: 'x' });
    expect(translateText('en-GB', value)).toBe('(no ID): x');
    expect(translateText('fr-FR', value)).toBe('(sans identifiant) : x');
  });
});
