import type { GameFaction } from '@/data/game/gameFactions';
import type { NomenclatureMode } from '@/data/game/nomenclature';
import { BUILTIN_RACES, getBuiltinRace, resolveBuiltinRaceName } from '@/data/game/races';
import type { LocaleId } from '@/i18n/types';
import type { CustomRace } from '../model/multiplayer';

export type RaceNaming = { mode: NomenclatureMode; locale: LocaleId };

export type RaceOption = { id: string; name: string; color: string; builtin: boolean };

export type RaceBarSlice = {
  raceId: string;
  name: string;
  color: string;
  percent: number;
  count?: number;
};

type CustomRaces = Readonly<Record<string, CustomRace>>;

export function builtinRaceOptions(naming: RaceNaming): RaceOption[] {
  return BUILTIN_RACES.map((race) => ({
    id: race.id,
    name: resolveBuiltinRaceName(race.id, naming.mode, naming.locale),
    color: race.color,
    builtin: true,
  }));
}

export function customRaceOptions(customRaces: CustomRaces, collator: Intl.Collator): RaceOption[] {
  return Object.values(customRaces)
    .map((race) => ({ id: race.id, name: race.name, color: race.color, builtin: false }))
    .sort((a, b) => collator.compare(a.name, b.name));
}

export function findRace(
  raceId: string,
  customRaces: CustomRaces,
  naming: RaceNaming,
): RaceOption | null {
  const builtin = getBuiltinRace(raceId);
  if (builtin) {
    return {
      id: builtin.id,
      name: resolveBuiltinRaceName(builtin.id, naming.mode, naming.locale),
      color: builtin.color,
      builtin: true,
    };
  }
  const custom = Object.hasOwn(customRaces, raceId) ? customRaces[raceId] : undefined;
  return custom ? { id: custom.id, name: custom.name, color: custom.color, builtin: false } : null;
}

export function gameFactionSlices(faction: GameFaction, naming: RaceNaming): RaceBarSlice[] {
  return faction.raceComposition
    .filter((entry) => entry.percent > 0)
    .map((entry) => ({
      raceId: entry.raceId,
      name: resolveBuiltinRaceName(entry.raceId, naming.mode, naming.locale),
      color: getBuiltinRace(entry.raceId)?.color ?? '#808080',
      percent: entry.percent,
    }))
    .sort((a, b) => b.percent - a.percent);
}
