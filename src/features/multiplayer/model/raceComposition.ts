import { getBuiltinRace, resolveBuiltinRaceName } from '@/data/game/races';
import type { NomenclatureMode } from '@/data/game/nomenclature';
import type { LocaleId } from '@/i18n/types';
import type { CustomRace, ServerPlayer } from './multiplayer';

export type RaceCompositionSlice = {
  raceId: string;
  name: string;
  color: string;
  count: number;
  percent: number;
  isBuiltin: boolean;
};

export type FactionRaceSummary = {
  totalMembers: number;
  knownRaceCount: number;
  unknownRaceCount: number;
  slices: RaceCompositionSlice[];
};

export type RaceCompositionNaming = { mode: NomenclatureMode; locale: LocaleId };

export function computeFactionRaceComposition(
  factionId: string,
  players: readonly ServerPlayer[] | Readonly<Record<string, ServerPlayer>>,
  customRaces: readonly CustomRace[] | Readonly<Record<string, CustomRace>>,
  { mode, locale }: RaceCompositionNaming,
): FactionRaceSummary {
  const customById = new Map(Object.values(customRaces).map((race) => [race.id, race]));
  const counts = new Map<string, number>();
  let totalMembers = 0;
  for (const player of Object.values(players)) {
    if (player.factionId !== factionId) continue;
    totalMembers += 1;
    if (player.raceId) counts.set(player.raceId, (counts.get(player.raceId) ?? 0) + 1);
  }

  const slices: RaceCompositionSlice[] = [];
  let knownRaceCount = 0;
  for (const [raceId, count] of counts) {
    const builtin = getBuiltinRace(raceId);
    const race = builtin ?? customById.get(raceId);
    if (!race) continue;
    slices.push({
      raceId,
      name: 'name' in race ? race.name : resolveBuiltinRaceName(race.id, mode, locale),
      color: race.color,
      count,
      percent: 0,
      isBuiltin: builtin !== undefined,
    });
    knownRaceCount += count;
  }

  const collator = new Intl.Collator(locale);
  const byName = (a: RaceCompositionSlice, b: RaceCompositionSlice) =>
    collator.compare(a.name, b.name) || a.raceId.localeCompare(b.raceId, 'en');

  // Le reste entier évite les écarts dus aux fractions flottantes en cas d'égalité.
  let remaining = 100;
  const remainders = slices.map((slice) => {
    const scaled = slice.count * 100;
    slice.percent = Math.floor(scaled / knownRaceCount);
    remaining -= slice.percent;
    return { slice, remainder: scaled % knownRaceCount };
  });
  remainders.sort((a, b) => b.remainder - a.remainder || byName(a.slice, b.slice));
  for (const { slice } of remainders.slice(0, remaining)) slice.percent += 1;
  slices.sort((a, b) => b.percent - a.percent || byName(a, b));

  return { totalMembers, knownRaceCount, unknownRaceCount: totalMembers - knownRaceCount, slices };
}
