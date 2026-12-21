import { describe, expect, it } from 'vitest';
import full from './nomenclature.json';
import base from './nomenclature.json?base';
import {
  ensureOfficialNomenclatureLoaded,
  getNomenclatureStatus,
  isOfficialNomenclatureLoaded,
  resolveFactionName,
  resolveLocationName,
} from './nomenclature';

type FullEntry = { sourceName: string; readableEn?: string; official: Record<string, string> };
const locations = full.locations as Record<string, FullEntry>;
const factions = full.factions as Record<string, Omit<FullEntry, 'readableEn'>>;

describe('découpage de nomenclature.json', () => {
  it('garde tous les noms anglais dans la partie embarquée, sans les traductions', () => {
    expect(Object.keys(base.locations).sort()).toEqual(Object.keys(locations).sort());
    expect(Object.keys(base.factions).sort()).toEqual(Object.keys(factions).sort());
    for (const [id, entry] of Object.entries(locations)) {
      expect(base.locations[id]).toEqual(
        entry.readableEn === undefined
          ? { sourceName: entry.sourceName }
          : { sourceName: entry.sourceName, readableEn: entry.readableEn },
      );
    }
    expect(JSON.stringify(base)).not.toContain('official"');
  });

  it('précalcule le nombre de lieux traduits par langue officielle', () => {
    for (const locale of ['fr-FR', 'es-ES', 'pt-BR', 'ru-RU'] as const) {
      const expected = Object.values(locations).filter((entry) => entry.official[locale]).length;
      expect(getNomenclatureStatus(locale).translatedLocations).toBe(expected);
    }
    expect(getNomenclatureStatus('es-419')).toMatchObject({ kind: 'regional-fallback' });
    expect(getNomenclatureStatus('it-IT')).toMatchObject({ kind: 'unavailable' });
    expect(getNomenclatureStatus('tr-TR')).toEqual({
      kind: 'unavailable',
      sourceLocale: 'en-GB',
      translatedLocations: 0,
    });
    expect(getNomenclatureStatus('en-US').translatedLocations).toBe(Object.keys(locations).length);
  });

  it('retombe sur le nom anglais tant que les traductions ne sont pas chargées, puis les utilise', async () => {
    const [id, entry] = Object.entries(locations).find(
      ([, e]) => e.official['fr-FR'] && e.official['fr-FR'] !== e.sourceName && !e.readableEn,
    )!;
    const [factionId, faction] = Object.entries(factions).find(
      ([, f]) => f.official['fr-FR'] && f.official['fr-FR'] !== f.sourceName,
    )!;
    if (!isOfficialNomenclatureLoaded()) {
      expect(resolveLocationName(id, entry.sourceName, 'official', 'fr-FR')).toBe(entry.sourceName);
    }
    await ensureOfficialNomenclatureLoaded();
    expect(isOfficialNomenclatureLoaded()).toBe(true);
    expect(resolveLocationName(id, entry.sourceName, 'official', 'fr-FR')).toBe(
      entry.official['fr-FR'],
    );
    expect(resolveLocationName(id, entry.sourceName, 'original', 'fr-FR')).toBe(entry.sourceName);
    expect(resolveFactionName(factionId, faction.sourceName, 'official', 'fr-FR')).toBe(
      faction.official['fr-FR'],
    );
    expect(resolveFactionName(factionId, faction.sourceName, 'official', 'it-IT')).toBe(
      faction.sourceName,
    );
    expect(resolveFactionName(factionId, faction.sourceName, 'official', 'tr-TR')).toBe(
      faction.sourceName,
    );
    expect(resolveLocationName(id, entry.sourceName, 'official', 'tr-TR')).toBe(entry.sourceName);
  });
});
