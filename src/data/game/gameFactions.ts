import type { LocaleId } from '@/i18n/types';
import { GAME_LOCATIONS } from './loadLocations';
import { resolveFactionName, type NomenclatureMode } from './nomenclature';
import type { BuiltinRaceId } from './races';

export const GAME_FACTION_PREFIX = 'game:';

export type GameFactionTier = 'major' | 'minor' | 'environment';
export type CompositionSource = 'wiki' | 'estimated' | 'none';
export type CanonicalStance = 'ally' | 'peace' | 'war';

export type RaceCompositionEntry = Readonly<{
  raceId: BuiltinRaceId;
  percent: number;
}>;

export type GameFactionDefaultRelation = Readonly<{
  toStringId: string;
  stance: CanonicalStance;
}>;

export type GameFaction = Readonly<{
  stringId: string;
  name: string;
  tier: GameFactionTier;
  color: string;
  raceComposition: readonly RaceCompositionEntry[];
  compositionSource: CompositionSource;
  hostileRaceIds: readonly BuiltinRaceId[];
  defaultRelations: readonly GameFactionDefaultRelation[];
}>;

export function toGameFactionKey(stringId: string): string {
  return `${GAME_FACTION_PREFIX}${stringId}`;
}

export function isGameFactionKey(id: string): boolean {
  return id.startsWith(GAME_FACTION_PREFIX) && id.length > GAME_FACTION_PREFIX.length;
}

export function fromGameFactionKey(id: string): string | null {
  return isGameFactionKey(id) ? id.slice(GAME_FACTION_PREFIX.length) : null;
}

const ALL_NON_HUMANS: readonly BuiltinRaceId[] = [
  'shek',
  'skeleton',
  'hive_prince',
  'hive_worker',
  'hive_soldier',
];

const ALL_ORGANICS: readonly BuiltinRaceId[] = [
  'greenlander',
  'scorchlander',
  'shek',
  'hive_prince',
  'hive_worker',
  'hive_soldier',
];

const ALL_PLAYABLE_RACES: readonly BuiltinRaceId[] = [
  'greenlander',
  'scorchlander',
  'shek',
  'skeleton',
  'hive_prince',
  'hive_worker',
  'hive_soldier',
];

const RAW_GAME_FACTIONS: readonly GameFaction[] = [
  // === MAJOR FACTIONS ===
  {
    stringId: 'defaultEmpireFactionSID',
    name: 'United Cities',
    tier: 'major',
    color: '#c9a23f',
    // Kenshi Wiki: UC cities mix Greenlanders & Scorchlanders broadly, with smaller Shek & Hiver presence
    raceComposition: [
      { raceId: 'greenlander', percent: 45 },
      { raceId: 'scorchlander', percent: 35 },
      { raceId: 'shek', percent: 10 },
      { raceId: 'hive_worker', percent: 5 },
      { raceId: 'hive_soldier', percent: 3 },
      { raceId: 'hive_prince', percent: 2 },
    ],
    compositionSource: 'estimated',
    hostileRaceIds: [],
    defaultRelations: [
      { toStringId: '1088-gamedata.base', stance: 'ally' }, // Traders Guild
      { toStringId: '1084-gamedata.base', stance: 'ally' }, // Slave Traders
      { toStringId: '54587-rebirth.mod', stance: 'peace' }, // Manhunters
      { toStringId: '1083-gamedata.base', stance: 'war' }, // The Holy Nation
      { toStringId: '58229-Dialogue.mod', stance: 'war' }, // Anti-Slavers
      { toStringId: '54297-rebirth.mod', stance: 'war' }, // Rebel Farmers
      { toStringId: '62805-rebirth.mod', stance: 'war' }, // Reavers
      { toStringId: '62806-rebirth.mod', stance: 'war' }, // Crab Raiders
      { toStringId: '63028-Dialogue.mod', stance: 'war' }, // Skin Bandits
    ],
  },
  {
    stringId: '1083-gamedata.base',
    name: 'The Holy Nation',
    tier: 'major',
    color: '#d9c48c',
    // Kenshi Wiki: The Holy Nation is a 100% Greenlander theocratic state
    raceComposition: [{ raceId: 'greenlander', percent: 100 }],
    compositionSource: 'wiki',
    // Hostile/xenophobic towards Shek, Hivers (without escort) and Skeletons (attack on sight)
    hostileRaceIds: ALL_NON_HUMANS,
    defaultRelations: [
      { toStringId: '11624-Dialogue (10).mod', stance: 'war' }, // Shek Kingdom
      { toStringId: 'defaultEmpireFactionSID', stance: 'war' }, // United Cities
      { toStringId: '49377-rebirth.mod', stance: 'war' }, // Flotsam Ninjas
      { toStringId: '18891-rebirth.mod', stance: 'war' }, // Mongrel
      { toStringId: '42022-rebirth.mod', stance: 'war' }, // Holy Nation Outlaws
      { toStringId: '58701-rebirth.mod', stance: 'war' }, // Raptors
    ],
  },
  {
    stringId: '11624-Dialogue (10).mod',
    name: 'Shek Kingdom',
    tier: 'major',
    color: '#7c6aa6',
    // Kenshi Wiki: Shek Kingdom is composed solely of Shek
    raceComposition: [{ raceId: 'shek', percent: 100 }],
    compositionSource: 'wiki',
    hostileRaceIds: [],
    defaultRelations: [
      { toStringId: '1083-gamedata.base', stance: 'war' }, // The Holy Nation
      { toStringId: 'defaultEmpireFactionSID', stance: 'peace' }, // United Cities (truce under Esata)
      { toStringId: '51357-rebirth.mod', stance: 'war' }, // Kral's Chosen
      { toStringId: '42257-rebirth.mod', stance: 'war' }, // Berserkers
      { toStringId: '56595-Dialogue.mod', stance: 'war' }, // Band of Bones
    ],
  },
  {
    stringId: '18000-gamedata.base',
    name: 'Western Hive',
    tier: 'major',
    color: '#a3894c',
    // Kenshi Wiki footnote 6: ~34 Princes, 264 Soldiers, 264 Workers (6% / 47% / 47%)
    raceComposition: [
      { raceId: 'hive_worker', percent: 47 },
      { raceId: 'hive_soldier', percent: 47 },
      { raceId: 'hive_prince', percent: 6 },
    ],
    compositionSource: 'wiki',
    hostileRaceIds: [],
    defaultRelations: [],
  },
  {
    stringId: '1233-gamedata.base',
    name: 'Tech Hunters',
    tier: 'major',
    color: '#4c8fa6',
    // Kenshi Wiki FCS spawn weights: Shek 100, Greenlander 100, Scorchlander 100, Hive Soldier 20, Hive Prince 10, Skeleton 5 (total 335)
    raceComposition: [
      { raceId: 'greenlander', percent: 30 },
      { raceId: 'scorchlander', percent: 30 },
      { raceId: 'shek', percent: 30 },
      { raceId: 'hive_soldier', percent: 6 },
      { raceId: 'hive_prince', percent: 3 },
      { raceId: 'skeleton', percent: 1 },
    ],
    compositionSource: 'wiki',
    hostileRaceIds: [],
    defaultRelations: [
      { toStringId: '18891-rebirth.mod', stance: 'ally' }, // Mongrel (+100)
      { toStringId: '16855-gamedata.base', stance: 'ally' }, // Cannibal Hunters (+100)
      { toStringId: '58229-Dialogue.mod', stance: 'peace' }, // Anti-Slavers (+15)
    ],
  },
  {
    stringId: '1088-gamedata.base',
    name: 'Traders Guild',
    tier: 'major',
    color: '#c97e36',
    // Kenshi Wiki FCS spawn weights: Scorchlander 100, Greenlander 70, Shek 50, Hive Soldier 10 (total 230)
    raceComposition: [
      { raceId: 'scorchlander', percent: 44 },
      { raceId: 'greenlander', percent: 30 },
      { raceId: 'shek', percent: 22 },
      { raceId: 'hive_soldier', percent: 4 },
    ],
    compositionSource: 'wiki',
    hostileRaceIds: [],
    defaultRelations: [
      { toStringId: 'defaultEmpireFactionSID', stance: 'ally' }, // United Cities (+100)
      { toStringId: '1084-gamedata.base', stance: 'ally' }, // Slave Traders (+100)
      { toStringId: '58229-Dialogue.mod', stance: 'war' }, // Anti-Slavers
    ],
  },
  {
    stringId: '1084-gamedata.base',
    name: 'Slave Traders',
    tier: 'major',
    color: '#9c4e36',
    raceComposition: [
      { raceId: 'greenlander', percent: 45 },
      { raceId: 'scorchlander', percent: 35 },
      { raceId: 'shek', percent: 15 },
      { raceId: 'hive_soldier', percent: 5 },
    ],
    compositionSource: 'estimated',
    hostileRaceIds: [],
    defaultRelations: [
      { toStringId: 'defaultEmpireFactionSID', stance: 'ally' }, // United Cities (+100)
      { toStringId: '1088-gamedata.base', stance: 'ally' }, // Traders Guild (+100)
      { toStringId: '54587-rebirth.mod', stance: 'ally' }, // Manhunters (+75)
      { toStringId: '58229-Dialogue.mod', stance: 'war' }, // Anti-Slavers (-100)
      { toStringId: '18891-rebirth.mod', stance: 'war' }, // Mongrel (-100)
      { toStringId: '54297-rebirth.mod', stance: 'war' }, // Rebel Farmers (-100)
    ],
  },
  {
    stringId: '56777-Dialogue.mod',
    name: 'Southern Hive',
    tier: 'major',
    color: '#c94c7a',
    raceComposition: [
      { raceId: 'hive_soldier', percent: 50 },
      { raceId: 'hive_worker', percent: 40 },
      { raceId: 'hive_prince', percent: 10 },
    ],
    compositionSource: 'estimated',
    // Kenshi Wiki: hostile to organic outsiders (ignores neutral Skeletons)
    hostileRaceIds: ALL_ORGANICS,
    defaultRelations: [
      { toStringId: '18000-gamedata.base', stance: 'war' }, // Western Hive (-100 unilateral)
    ],
  },
  {
    stringId: '41162-Dialogue.mod',
    name: 'Swampers',
    tier: 'major',
    color: '#5a8f6a',
    raceComposition: [
      { raceId: 'greenlander', percent: 40 },
      { raceId: 'scorchlander', percent: 35 },
      { raceId: 'shek', percent: 15 },
      { raceId: 'hive_worker', percent: 5 },
      { raceId: 'skeleton', percent: 5 },
    ],
    compositionSource: 'estimated',
    hostileRaceIds: [],
    defaultRelations: [
      { toStringId: '48814-Dialogue.mod', stance: 'peace' }, // Hounds
      { toStringId: '48791-Dialogue.mod', stance: 'peace' }, // Grayflayers
      { toStringId: '48743-Dialogue.mod', stance: 'peace' }, // Blackshifters
      { toStringId: '48753-Dialogue.mod', stance: 'peace' }, // Stone Rats
    ],
  },
  {
    stringId: '518-gamedata.base',
    name: 'Cannibals',
    tier: 'major',
    color: '#a83636',
    // Non-playable Cannibal human sub-race; mapped to Scorchlander/Greenlander estimate
    raceComposition: [
      { raceId: 'scorchlander', percent: 60 },
      { raceId: 'greenlander', percent: 40 },
    ],
    compositionSource: 'estimated',
    hostileRaceIds: ALL_ORGANICS,
    defaultRelations: [
      { toStringId: '513-gamedata.base', stance: 'war' }, // Deadcat
      { toStringId: '16855-gamedata.base', stance: 'war' }, // Cannibal Hunters
      { toStringId: '49377-rebirth.mod', stance: 'war' }, // Flotsam Ninjas
    ],
  },

  // === MINOR FACTIONS ===
  {
    stringId: '513-gamedata.base',
    name: 'Deadcat',
    tier: 'minor',
    color: '#4e8a8a',
    // Kenshi Wiki FCS spawn weights: Scorchlander 200, Greenlander 70, Shek 10 (total 280)
    raceComposition: [
      { raceId: 'scorchlander', percent: 71 },
      { raceId: 'greenlander', percent: 25 },
      { raceId: 'shek', percent: 4 },
    ],
    compositionSource: 'wiki',
    hostileRaceIds: [],
    defaultRelations: [
      { toStringId: '518-gamedata.base', stance: 'war' }, // Cannibals (-100)
      { toStringId: '200-gamedata.base', stance: 'war' }, // Dust Bandits (-50)
    ],
  },
  {
    stringId: '49377-rebirth.mod',
    name: 'Flotsam Ninjas',
    tier: 'minor',
    color: '#4e78a8',
    // Kenshi Wiki FCS spawn weights: Greenlander 200, Scorchlander 100, Shek 10 (total 310)
    raceComposition: [
      { raceId: 'greenlander', percent: 65 },
      { raceId: 'scorchlander', percent: 32 },
      { raceId: 'shek', percent: 3 },
    ],
    compositionSource: 'wiki',
    hostileRaceIds: [],
    defaultRelations: [
      { toStringId: '1083-gamedata.base', stance: 'war' }, // The Holy Nation (-100)
      { toStringId: '513-gamedata.base', stance: 'ally' }, // Deadcat (+100)
    ],
  },
  {
    stringId: '62805-rebirth.mod',
    name: 'Reavers',
    tier: 'minor',
    color: '#b5563c',
    // Kenshi Wiki FCS spawn weights: Greenlander 100, Shek 100, Scorchlander 50 (total 250)
    raceComposition: [
      { raceId: 'greenlander', percent: 40 },
      { raceId: 'shek', percent: 40 },
      { raceId: 'scorchlander', percent: 20 },
    ],
    compositionSource: 'wiki',
    hostileRaceIds: [],
    defaultRelations: [
      { toStringId: '62792-rebirth.mod', stance: 'war' }, // Skeleton Bandits (-100)
      { toStringId: '63028-Dialogue.mod', stance: 'war' }, // Skin Bandits (-100)
      { toStringId: '62806-rebirth.mod', stance: 'war' }, // Crab Raiders (-100)
      { toStringId: 'defaultEmpireFactionSID', stance: 'war' }, // United Cities (-100)
    ],
  },
  {
    stringId: '63028-Dialogue.mod',
    name: 'Skin Bandits',
    tier: 'minor',
    color: '#b8766e',
    // Kenshi Wiki: 100% Skeletons led by Savant (a single human)
    raceComposition: [{ raceId: 'skeleton', percent: 100 }],
    compositionSource: 'wiki',
    // Kenshi Wiki: hunts Humans for their skin; neutral to Skeleton, Shek, Hivers
    hostileRaceIds: ['greenlander', 'scorchlander'],
    defaultRelations: [
      { toStringId: '57737-rebirth.mod', stance: 'ally' }, // Skeleton Legion (+100)
      { toStringId: '62805-rebirth.mod', stance: 'war' }, // Reavers (-100)
      { toStringId: '62806-rebirth.mod', stance: 'war' }, // Crab Raiders (-100)
      { toStringId: 'defaultEmpireFactionSID', stance: 'war' }, // United Cities (-100)
    ],
  },
  {
    stringId: '62806-rebirth.mod',
    name: 'Crab Raiders',
    tier: 'minor',
    color: '#c95b42',
    // Kenshi Wiki: Scorchlander faction worshipping crabs
    raceComposition: [{ raceId: 'scorchlander', percent: 100 }],
    compositionSource: 'wiki',
    hostileRaceIds: [],
    defaultRelations: [
      { toStringId: '56108-rebirth.mod', stance: 'ally' }, // Crabs (+100)
      { toStringId: '62805-rebirth.mod', stance: 'war' }, // Reavers (-100)
      { toStringId: '62792-rebirth.mod', stance: 'war' }, // Skeleton Bandits (-100)
      { toStringId: 'defaultEmpireFactionSID', stance: 'war' }, // United Cities (-100)
    ],
  },
  {
    stringId: '42097-rebirth.mod',
    name: 'Nomads',
    tier: 'minor',
    color: '#8f9c54',
    raceComposition: [
      { raceId: 'greenlander', percent: 45 },
      { raceId: 'scorchlander', percent: 45 },
      { raceId: 'shek', percent: 10 },
    ],
    compositionSource: 'estimated',
    hostileRaceIds: [],
    defaultRelations: [],
  },
  {
    stringId: '57737-rebirth.mod',
    name: 'Skeleton Legion',
    tier: 'minor',
    color: '#5f738a',
    raceComposition: [{ raceId: 'skeleton', percent: 100 }],
    compositionSource: 'wiki',
    hostileRaceIds: ALL_PLAYABLE_RACES,
    defaultRelations: [],
  },
  {
    stringId: '42022-rebirth.mod',
    name: 'Holy Nation Outlaws',
    tier: 'minor',
    color: '#9e8c5e',
    raceComposition: [
      { raceId: 'greenlander', percent: 65 },
      { raceId: 'scorchlander', percent: 25 },
      { raceId: 'shek', percent: 10 },
    ],
    compositionSource: 'estimated',
    hostileRaceIds: [],
    defaultRelations: [
      { toStringId: '1083-gamedata.base', stance: 'war' }, // The Holy Nation
    ],
  },
  {
    stringId: '18893-rebirth.mod',
    name: 'Fogmen',
    tier: 'minor',
    color: '#738294',
    // Deadhive drones: majority workers, some soldiers & princes
    raceComposition: [
      { raceId: 'hive_worker', percent: 70 },
      { raceId: 'hive_soldier', percent: 20 },
      { raceId: 'hive_prince', percent: 10 },
    ],
    compositionSource: 'estimated',
    hostileRaceIds: ALL_ORGANICS,
    defaultRelations: [
      { toStringId: '18891-rebirth.mod', stance: 'war' }, // Mongrel
    ],
  },
  {
    stringId: '96359-rebirth.mod',
    name: 'Fishmen',
    tier: 'minor',
    color: '#4c7e78',
    // Non-playable Fishman race
    raceComposition: [],
    compositionSource: 'none',
    hostileRaceIds: ALL_PLAYABLE_RACES,
    defaultRelations: [],
  },
  {
    stringId: '54587-rebirth.mod',
    name: 'Manhunters',
    tier: 'minor',
    color: '#a66b46',
    raceComposition: [
      { raceId: 'greenlander', percent: 45 },
      { raceId: 'scorchlander', percent: 35 },
      { raceId: 'shek', percent: 20 },
    ],
    compositionSource: 'estimated',
    hostileRaceIds: [],
    defaultRelations: [
      { toStringId: '1084-gamedata.base', stance: 'ally' }, // Slave Traders
      { toStringId: 'defaultEmpireFactionSID', stance: 'peace' }, // United Cities
      { toStringId: '58229-Dialogue.mod', stance: 'war' }, // Anti-Slavers
    ],
  },
  {
    stringId: '48743-Dialogue.mod',
    name: 'Blackshifters',
    tier: 'minor',
    color: '#5a6375',
    raceComposition: [
      { raceId: 'greenlander', percent: 40 },
      { raceId: 'scorchlander', percent: 40 },
      { raceId: 'shek', percent: 20 },
    ],
    compositionSource: 'estimated',
    hostileRaceIds: [],
    defaultRelations: [{ toStringId: '41162-Dialogue.mod', stance: 'peace' }],
  },
  {
    stringId: '1533874-rebirth.mod',
    name: 'Second Empire Exile',
    tier: 'minor',
    color: '#63788f',
    // Cat-Lon & Ashlands Skeletons
    raceComposition: [{ raceId: 'skeleton', percent: 100 }],
    compositionSource: 'wiki',
    hostileRaceIds: ALL_PLAYABLE_RACES,
    defaultRelations: [{ toStringId: '57737-rebirth.mod', stance: 'ally' }],
  },
  {
    stringId: '18891-rebirth.mod',
    name: 'Mongrel',
    tier: 'minor',
    color: '#6a829c',
    raceComposition: [
      { raceId: 'greenlander', percent: 35 },
      { raceId: 'scorchlander', percent: 30 },
      { raceId: 'shek', percent: 20 },
      { raceId: 'hive_worker', percent: 7 },
      { raceId: 'hive_prince', percent: 4 },
      { raceId: 'skeleton', percent: 4 },
    ],
    compositionSource: 'estimated',
    hostileRaceIds: [],
    defaultRelations: [
      { toStringId: '1233-gamedata.base', stance: 'ally' }, // Tech Hunters (+100)
      { toStringId: '18893-rebirth.mod', stance: 'war' }, // Fogmen
    ],
  },
  {
    stringId: '200-gamedata.base',
    name: 'Dust Bandits',
    tier: 'minor',
    color: '#b0864a',
    raceComposition: [
      { raceId: 'greenlander', percent: 50 },
      { raceId: 'scorchlander', percent: 35 },
      { raceId: 'shek', percent: 15 },
    ],
    compositionSource: 'estimated',
    hostileRaceIds: [],
    defaultRelations: [
      { toStringId: '513-gamedata.base', stance: 'war' }, // Deadcat
    ],
  },
  {
    stringId: '18007-rebirth.mod',
    name: 'Black Dragon Ninjas',
    tier: 'minor',
    color: '#4f5466',
    raceComposition: [
      { raceId: 'greenlander', percent: 50 },
      { raceId: 'scorchlander', percent: 50 },
    ],
    compositionSource: 'estimated',
    hostileRaceIds: [],
    defaultRelations: [],
  },
  {
    stringId: '42257-rebirth.mod',
    name: 'Berserkers',
    tier: 'minor',
    color: '#8f527a',
    raceComposition: [{ raceId: 'shek', percent: 100 }],
    compositionSource: 'wiki',
    hostileRaceIds: ALL_PLAYABLE_RACES,
    defaultRelations: [
      { toStringId: '1083-gamedata.base', stance: 'war' }, // The Holy Nation
      { toStringId: '11624-Dialogue (10).mod', stance: 'war' }, // Shek Kingdom
    ],
  },
  {
    stringId: '51652-rebirth.mod',
    name: 'Red Sabres',
    tier: 'minor',
    color: '#b54646',
    raceComposition: [
      { raceId: 'greenlander', percent: 45 },
      { raceId: 'scorchlander', percent: 40 },
      { raceId: 'shek', percent: 15 },
    ],
    compositionSource: 'estimated',
    hostileRaceIds: [],
    defaultRelations: [{ toStringId: '51638-rebirth.mod', stance: 'war' }],
  },
  {
    stringId: '51638-rebirth.mod',
    name: 'Swamp Ninjas',
    tier: 'minor',
    color: '#4d7857',
    raceComposition: [
      { raceId: 'scorchlander', percent: 50 },
      { raceId: 'greenlander', percent: 40 },
      { raceId: 'shek', percent: 10 },
    ],
    compositionSource: 'estimated',
    hostileRaceIds: [],
    defaultRelations: [{ toStringId: '51652-rebirth.mod', stance: 'war' }],
  },
  {
    stringId: '58229-Dialogue.mod',
    name: 'Anti-Slavers',
    tier: 'minor',
    color: '#4f9d57',
    // Kenshi Wiki: uniform equal chances across all 7 playable races
    raceComposition: [
      { raceId: 'greenlander', percent: 15 },
      { raceId: 'scorchlander', percent: 14 },
      { raceId: 'shek', percent: 14 },
      { raceId: 'skeleton', percent: 14 },
      { raceId: 'hive_prince', percent: 14 },
      { raceId: 'hive_worker', percent: 14 },
      { raceId: 'hive_soldier', percent: 15 },
    ],
    compositionSource: 'wiki',
    hostileRaceIds: [],
    defaultRelations: [
      { toStringId: 'defaultEmpireFactionSID', stance: 'war' }, // United Cities (-100)
      { toStringId: '1088-gamedata.base', stance: 'war' }, // Traders Guild (-100)
      { toStringId: '1084-gamedata.base', stance: 'war' }, // Slave Traders (-100)
      { toStringId: '54587-rebirth.mod', stance: 'war' }, // Manhunters (-100)
      { toStringId: '42264-gamedata.base', stance: 'war' }, // United Heroes League (-100)
      { toStringId: '1083-gamedata.base', stance: 'war' }, // The Holy Nation (-50)
      { toStringId: '200-gamedata.base', stance: 'war' }, // Dust Bandits (-100)
      { toStringId: '518-gamedata.base', stance: 'war' }, // Cannibals (-100)
      { toStringId: '51646-Dialogue.mod', stance: 'ally' }, // Empire Peasants (+70)
      { toStringId: '49377-rebirth.mod', stance: 'ally' }, // Flotsam Ninjas (+70)
      { toStringId: '1233-gamedata.base', stance: 'ally' }, // Tech Hunters (+70)
      { toStringId: '41162-Dialogue.mod', stance: 'peace' }, // Swampers (+20)
    ],
  },
  {
    stringId: '54297-rebirth.mod',
    name: 'Rebel Farmers',
    tier: 'minor',
    color: '#9c7d46',
    raceComposition: [
      { raceId: 'greenlander', percent: 50 },
      { raceId: 'scorchlander', percent: 35 },
      { raceId: 'shek', percent: 10 },
      { raceId: 'hive_worker', percent: 5 },
    ],
    compositionSource: 'estimated',
    hostileRaceIds: [],
    defaultRelations: [
      { toStringId: 'defaultEmpireFactionSID', stance: 'war' }, // United Cities
      { toStringId: '1084-gamedata.base', stance: 'war' }, // Slave Traders
      { toStringId: '1088-gamedata.base', stance: 'war' }, // Traders Guild
      { toStringId: '58229-Dialogue.mod', stance: 'peace' }, // Anti-Slavers
    ],
  },
  {
    stringId: '48791-Dialogue.mod',
    name: 'Grayflayers',
    tier: 'minor',
    color: '#6b7a6b',
    raceComposition: [
      { raceId: 'greenlander', percent: 45 },
      { raceId: 'scorchlander', percent: 40 },
      { raceId: 'shek', percent: 15 },
    ],
    compositionSource: 'estimated',
    hostileRaceIds: [],
    defaultRelations: [{ toStringId: '41162-Dialogue.mod', stance: 'peace' }],
  },
  {
    stringId: '16855-gamedata.base',
    name: 'Cannibal Hunters',
    tier: 'minor',
    color: '#4e8268',
    raceComposition: [
      { raceId: 'greenlander', percent: 35 },
      { raceId: 'scorchlander', percent: 35 },
      { raceId: 'shek', percent: 25 },
      { raceId: 'skeleton', percent: 5 },
    ],
    compositionSource: 'estimated',
    hostileRaceIds: [],
    defaultRelations: [
      { toStringId: '1233-gamedata.base', stance: 'ally' }, // Tech Hunters
      { toStringId: '518-gamedata.base', stance: 'war' }, // Cannibals
    ],
  },
  {
    stringId: '62792-rebirth.mod',
    name: 'Skeleton Bandits',
    tier: 'minor',
    color: '#73828f',
    // Humans pretending to be Skeletons, led by Elder (a Skeleton)
    raceComposition: [
      { raceId: 'greenlander', percent: 55 },
      { raceId: 'scorchlander', percent: 40 },
      { raceId: 'skeleton', percent: 5 },
    ],
    compositionSource: 'estimated',
    hostileRaceIds: [],
    defaultRelations: [
      { toStringId: '57737-rebirth.mod', stance: 'ally' }, // Skeleton Legion (+100)
      { toStringId: '62805-rebirth.mod', stance: 'war' }, // Reavers
      { toStringId: '62806-rebirth.mod', stance: 'war' }, // Crab Raiders
    ],
  },
  {
    stringId: '96261-rebirth.mod',
    name: 'The Gorrillo Bandits',
    tier: 'minor',
    color: '#8a6b54',
    raceComposition: [
      { raceId: 'greenlander', percent: 40 },
      { raceId: 'scorchlander', percent: 35 },
      { raceId: 'shek', percent: 25 },
    ],
    compositionSource: 'estimated',
    hostileRaceIds: [],
    defaultRelations: [],
  },
  {
    stringId: '48753-Dialogue.mod',
    name: 'Stone Rats',
    tier: 'minor',
    color: '#7a756c',
    raceComposition: [
      { raceId: 'greenlander', percent: 45 },
      { raceId: 'scorchlander', percent: 35 },
      { raceId: 'shek', percent: 20 },
    ],
    compositionSource: 'estimated',
    hostileRaceIds: [],
    defaultRelations: [
      { toStringId: '41162-Dialogue.mod', stance: 'peace' },
      { toStringId: '48814-Dialogue.mod', stance: 'war' }, // Hounds rivalry
    ],
  },
  {
    stringId: '48814-Dialogue.mod',
    name: 'Hounds',
    tier: 'minor',
    color: '#5b8262',
    raceComposition: [
      { raceId: 'greenlander', percent: 40 },
      { raceId: 'scorchlander', percent: 35 },
      { raceId: 'shek', percent: 20 },
      { raceId: 'hive_soldier', percent: 5 },
    ],
    compositionSource: 'estimated',
    hostileRaceIds: [],
    defaultRelations: [
      { toStringId: '41162-Dialogue.mod', stance: 'ally' },
      { toStringId: '48753-Dialogue.mod', stance: 'war' }, // Stone Rats
    ],
  },
  {
    stringId: '97613-rebirth.mod',
    name: 'Thrall Masters',
    tier: 'minor',
    color: '#6e7e94',
    raceComposition: [{ raceId: 'skeleton', percent: 100 }],
    compositionSource: 'wiki',
    hostileRaceIds: ALL_PLAYABLE_RACES,
    defaultRelations: [],
  },
  {
    stringId: '51646-Dialogue.mod',
    name: 'Empire Peasants',
    tier: 'minor',
    color: '#a69668',
    // Kenshi Wiki United Cities footnote 49: Empire Peasants are 75% Hivers
    raceComposition: [
      { raceId: 'hive_worker', percent: 50 },
      { raceId: 'hive_soldier', percent: 15 },
      { raceId: 'hive_prince', percent: 10 },
      { raceId: 'greenlander', percent: 15 },
      { raceId: 'scorchlander', percent: 10 },
    ],
    compositionSource: 'wiki',
    hostileRaceIds: [],
    defaultRelations: [
      { toStringId: '1083-gamedata.base', stance: 'war' }, // The Holy Nation (-100)
      { toStringId: '58229-Dialogue.mod', stance: 'peace' }, // Anti-Slavers
    ],
  },
  {
    stringId: '1085-gamedata.base',
    name: 'Sand ninjas',
    tier: 'minor',
    color: '#b89458',
    raceComposition: [
      { raceId: 'scorchlander', percent: 60 },
      { raceId: 'greenlander', percent: 40 },
    ],
    compositionSource: 'estimated',
    hostileRaceIds: [],
    defaultRelations: [{ toStringId: 'defaultEmpireFactionSID', stance: 'war' }],
  },
  {
    stringId: '95512-rebirth.mod',
    name: 'Scavengers',
    tier: 'minor',
    color: '#8f7b5c',
    raceComposition: [
      { raceId: 'greenlander', percent: 40 },
      { raceId: 'scorchlander', percent: 40 },
      { raceId: 'shek', percent: 20 },
    ],
    compositionSource: 'estimated',
    hostileRaceIds: [],
    defaultRelations: [],
  },
  {
    stringId: '56595-Dialogue.mod',
    name: 'Band of Bones',
    tier: 'minor',
    color: '#87638f',
    raceComposition: [{ raceId: 'shek', percent: 100 }],
    compositionSource: 'wiki',
    hostileRaceIds: [],
    defaultRelations: [{ toStringId: '11624-Dialogue (10).mod', stance: 'war' }],
  },
  {
    stringId: '51357-rebirth.mod',
    name: "Kral's Chosen",
    tier: 'minor',
    color: '#6b4c8f',
    raceComposition: [{ raceId: 'shek', percent: 100 }],
    compositionSource: 'wiki',
    hostileRaceIds: ['greenlander', 'scorchlander', 'hive_prince', 'hive_worker', 'hive_soldier'],
    defaultRelations: [
      { toStringId: '1083-gamedata.base', stance: 'war' }, // The Holy Nation
      { toStringId: '11624-Dialogue (10).mod', stance: 'war' }, // Shek Kingdom
    ],
  },
  {
    stringId: '56644-Dialogue.mod',
    name: 'Black Dog',
    tier: 'minor',
    color: '#5c5954',
    raceComposition: [
      { raceId: 'greenlander', percent: 40 },
      { raceId: 'scorchlander', percent: 40 },
      { raceId: 'shek', percent: 20 },
    ],
    compositionSource: 'estimated',
    hostileRaceIds: [],
    defaultRelations: [],
  },
  {
    stringId: '97072-Dialogue.mod',
    name: 'Preacher Cult',
    tier: 'minor',
    color: '#a38956',
    raceComposition: [
      { raceId: 'greenlander', percent: 70 },
      { raceId: 'scorchlander', percent: 30 },
    ],
    compositionSource: 'estimated',
    hostileRaceIds: [],
    defaultRelations: [],
  },
  {
    stringId: '42264-gamedata.base',
    name: 'United Heroes League',
    tier: 'minor',
    color: '#b89442',
    raceComposition: [
      { raceId: 'greenlander', percent: 65 },
      { raceId: 'scorchlander', percent: 35 },
    ],
    compositionSource: 'estimated',
    // Xenophobic human supremacists in UC territory
    hostileRaceIds: ALL_NON_HUMANS,
    defaultRelations: [
      { toStringId: 'defaultEmpireFactionSID', stance: 'peace' },
      { toStringId: '1088-gamedata.base', stance: 'peace' },
      { toStringId: '58229-Dialogue.mod', stance: 'war' },
    ],
  },
  {
    stringId: '42088-rebirth.mod',
    name: 'Skeletons',
    tier: 'minor',
    color: '#5c8599',
    // Black Desert City Skeletons
    raceComposition: [{ raceId: 'skeleton', percent: 100 }],
    compositionSource: 'wiki',
    hostileRaceIds: [],
    defaultRelations: [],
  },

  // === ENVIRONMENT / RUINS / WILDLIFE (NON-FACTIONS) ===
  {
    stringId: '49356-rebirth.mod',
    name: 'Second Empire',
    tier: 'environment',
    color: '#6b7582',
    raceComposition: [{ raceId: 'skeleton', percent: 100 }],
    compositionSource: 'wiki',
    hostileRaceIds: [],
    defaultRelations: [],
  },
  {
    stringId: '48671-rebirth.mod',
    name: 'Ancient Ruins',
    tier: 'environment',
    color: '#7a756c',
    raceComposition: [],
    compositionSource: 'none',
    hostileRaceIds: [],
    defaultRelations: [],
  },
  {
    stringId: '48708-rebirth.mod',
    name: 'Floodland Ruins',
    tier: 'environment',
    color: '#6a7a80',
    raceComposition: [],
    compositionSource: 'none',
    hostileRaceIds: [],
    defaultRelations: [],
  },
  {
    stringId: 'nofac',
    name: 'No Faction',
    tier: 'environment',
    color: '#75716b',
    raceComposition: [],
    compositionSource: 'none',
    hostileRaceIds: [],
    defaultRelations: [],
  },
  {
    stringId: '51331-rebirth.mod',
    name: 'Spiders',
    tier: 'environment',
    color: '#825848',
    raceComposition: [],
    compositionSource: 'none',
    hostileRaceIds: ALL_ORGANICS,
    defaultRelations: [],
  },
  {
    stringId: '58701-rebirth.mod',
    name: 'Raptors',
    tier: 'environment',
    color: '#7c8a4f',
    raceComposition: [],
    compositionSource: 'none',
    hostileRaceIds: [],
    defaultRelations: [],
  },
  {
    stringId: '56108-rebirth.mod',
    name: 'Crabs',
    tier: 'environment',
    color: '#a85a48',
    raceComposition: [],
    compositionSource: 'none',
    hostileRaceIds: [],
    defaultRelations: [{ toStringId: '62806-rebirth.mod', stance: 'ally' }],
  },
  {
    stringId: '42085-rebirth.mod',
    name: 'Old Machines',
    tier: 'environment',
    color: '#5c6b78',
    raceComposition: [],
    compositionSource: 'none',
    hostileRaceIds: ALL_PLAYABLE_RACES,
    defaultRelations: [],
  },
  {
    stringId: '3943-gamedata.base',
    name: 'Wildlife',
    tier: 'environment',
    color: '#6f8256',
    raceComposition: [],
    compositionSource: 'none',
    hostileRaceIds: [],
    defaultRelations: [],
  },
  {
    stringId: '1209-gamedata.base',
    name: 'Fisher',
    tier: 'environment',
    color: '#5a7d8a',
    raceComposition: [],
    compositionSource: 'none',
    hostileRaceIds: [],
    defaultRelations: [],
  },
  {
    stringId: '51812-rebirth.mod',
    name: 'Gutters',
    tier: 'environment',
    color: '#9e5348',
    raceComposition: [],
    compositionSource: 'none',
    hostileRaceIds: ALL_ORGANICS,
    defaultRelations: [],
  },
];

function freezeFaction(faction: GameFaction): GameFaction {
  return Object.freeze({
    ...faction,
    raceComposition: Object.freeze(faction.raceComposition.map((entry) => Object.freeze(entry))),
    hostileRaceIds: Object.freeze([...faction.hostileRaceIds]),
    defaultRelations: Object.freeze(faction.defaultRelations.map((rel) => Object.freeze(rel))),
  });
}

export const GAME_FACTIONS: readonly GameFaction[] = Object.freeze(
  RAW_GAME_FACTIONS.map(freezeFaction),
);

const FACTION_BY_STRING_ID: ReadonlyMap<string, GameFaction> = new Map(
  GAME_FACTIONS.map((faction) => [faction.stringId, faction]),
);

const LOCATION_COUNTS: ReadonlyMap<string, number> = (() => {
  const counts = new Map<string, number>();
  for (const location of GAME_LOCATIONS) {
    const stringId = location.faction?.stringId;
    if (!stringId) continue;
    counts.set(stringId, (counts.get(stringId) ?? 0) + 1);
  }
  return counts;
})();

export function getGameFaction(stringId: string): GameFaction | undefined {
  return FACTION_BY_STRING_ID.get(stringId);
}

export function hasGameFaction(stringId: string): boolean {
  return FACTION_BY_STRING_ID.has(stringId);
}

export function getGameFactionLocationCount(stringId: string): number {
  return LOCATION_COUNTS.get(stringId) ?? 0;
}

export function getGameLocationsByFaction(stringId: string): readonly string[] {
  return GAME_LOCATIONS.filter((location) => location.faction?.stringId === stringId).map(
    (location) => location.id,
  );
}

export function displayGameFactionName(
  faction: Pick<GameFaction, 'stringId' | 'name'>,
  mode: NomenclatureMode,
  locale: LocaleId,
): string {
  return resolveFactionName(faction.stringId, faction.name, mode, locale) ?? faction.name;
}
