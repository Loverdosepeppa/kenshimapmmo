import type { LocaleId } from '@/i18n/types';
import type { NomenclatureMode } from './nomenclature';

export const BUILTIN_RACE_IDS = [
  'greenlander',
  'scorchlander',
  'shek',
  'skeleton',
  'hive_prince',
  'hive_worker',
  'hive_soldier',
] as const;

export type BuiltinRaceId = (typeof BUILTIN_RACE_IDS)[number];

export type RaceFamily = 'human' | 'shek' | 'skeleton' | 'hive';

export type BuiltinRace = Readonly<{
  id: BuiltinRaceId;
  family: RaceFamily;
  originalName: string;
  color: string;
  localizedNames: Readonly<Record<LocaleId, string>>;
}>;

export const BUILTIN_RACES: readonly BuiltinRace[] = Object.freeze([
  Object.freeze({
    id: 'greenlander',
    family: 'human',
    originalName: 'Greenlander',
    color: '#d4a359',
    localizedNames: Object.freeze({
      'fr-FR': 'Terre-Verte',
      'en-GB': 'Greenlander',
      'en-US': 'Greenlander',
      'es-ES': 'Tierraverde',
      'es-419': 'Tierraverde',
      'ru-RU': 'Зеленоземец',
      'uk-UA': 'Зеленоземець',
      'it-IT': 'Terreverde',
      'pt-PT': 'Terraverde',
      'pt-BR': 'Terraverde',
      'tr-TR': 'Yeşilyurtlu',
    }),
  }),
  Object.freeze({
    id: 'scorchlander',
    family: 'human',
    originalName: 'Scorchlander',
    color: '#b86b3a',
    localizedNames: Object.freeze({
      'fr-FR': 'Terre-Brûlée',
      'en-GB': 'Scorchlander',
      'en-US': 'Scorchlander',
      'es-ES': 'Tierraquemada',
      'es-419': 'Tierraquemada',
      'ru-RU': 'Жженоземец',
      'uk-UA': 'Вогнеземець',
      'it-IT': 'Terrearse',
      'pt-PT': 'Terraqueimada',
      'pt-BR': 'Terraqueimada',
      'tr-TR': 'Yanıkyurtlu',
    }),
  }),
  Object.freeze({
    id: 'shek',
    family: 'shek',
    originalName: 'Shek',
    color: '#7c6aa6',
    localizedNames: Object.freeze({
      'fr-FR': 'Shek',
      'en-GB': 'Shek',
      'en-US': 'Shek',
      'es-ES': 'Shek',
      'es-419': 'Shek',
      'ru-RU': 'Шек',
      'uk-UA': 'Шек',
      'it-IT': 'Shek',
      'pt-PT': 'Shek',
      'pt-BR': 'Shek',
      'tr-TR': 'Shek',
    }),
  }),
  Object.freeze({
    id: 'skeleton',
    family: 'skeleton',
    originalName: 'Skeleton',
    color: '#6b8e9e',
    localizedNames: Object.freeze({
      'fr-FR': 'Squelette',
      'en-GB': 'Skeleton',
      'en-US': 'Skeleton',
      'es-ES': 'Esqueleto',
      'es-419': 'Esqueleto',
      'ru-RU': 'Скелет',
      'uk-UA': 'Скелет',
      'it-IT': 'Scheletro',
      'pt-PT': 'Esqueleto',
      'pt-BR': 'Esqueleto',
      'tr-TR': 'İskelet',
    }),
  }),
  Object.freeze({
    id: 'hive_prince',
    family: 'hive',
    originalName: 'Hive Prince',
    color: '#c98e4b',
    localizedNames: Object.freeze({
      'fr-FR': 'Prince de la Ruche',
      'en-GB': 'Hive Prince',
      'en-US': 'Hive Prince',
      'es-ES': 'Príncipe de la Colmena',
      'es-419': 'Príncipe de la Colmena',
      'ru-RU': 'Принц Роя',
      'uk-UA': 'Принц Рою',
      'it-IT': 'Principe dell’Alveare',
      'pt-PT': 'Príncipe da Colmeia',
      'pt-BR': 'Príncipe da Colmeia',
      'tr-TR': 'Kovan Prensi',
    }),
  }),
  Object.freeze({
    id: 'hive_worker',
    family: 'hive',
    originalName: 'Hive Worker Drone',
    color: '#6a9e5f',
    localizedNames: Object.freeze({
      'fr-FR': 'Ouvrier de la Ruche',
      'en-GB': 'Hive Worker Drone',
      'en-US': 'Hive Worker Drone',
      'es-ES': 'Obrero de la Colmena',
      'es-419': 'Obrero de la Colmena',
      'ru-RU': 'Рабочий трутень Роя',
      'uk-UA': 'Робочий трутень Рою',
      'it-IT': 'Operaio dell’Alveare',
      'pt-PT': 'Operário da Colmeia',
      'pt-BR': 'Operário da Colmeia',
      'tr-TR': 'Kovan İşçi Dronu',
    }),
  }),
  Object.freeze({
    id: 'hive_soldier',
    family: 'hive',
    originalName: 'Hive Soldier Drone',
    color: '#b85042',
    localizedNames: Object.freeze({
      'fr-FR': 'Soldat de la Ruche',
      'en-GB': 'Hive Soldier Drone',
      'en-US': 'Hive Soldier Drone',
      'es-ES': 'Soldado de la Colmena',
      'es-419': 'Soldado de la Colmena',
      'ru-RU': 'Трутень-солдат Роя',
      'uk-UA': 'Трутень-солдат Рою',
      'it-IT': 'Soldato dell’Alveare',
      'pt-PT': 'Soldado da Colmeia',
      'pt-BR': 'Soldado da Colmeia',
      'tr-TR': 'Kovan Asker Dronu',
    }),
  }),
]);

const RACE_BY_ID: ReadonlyMap<string, BuiltinRace> = new Map(
  BUILTIN_RACES.map((race) => [race.id, race]),
);

export function isBuiltinRaceId(id: string): id is BuiltinRaceId {
  return RACE_BY_ID.has(id);
}

export function getBuiltinRace(id: string): BuiltinRace | undefined {
  return RACE_BY_ID.get(id);
}

export function resolveBuiltinRaceName(
  id: BuiltinRaceId,
  mode: NomenclatureMode,
  locale: LocaleId,
): string {
  const race = RACE_BY_ID.get(id);
  if (!race) return id;
  if (mode === 'original') return race.originalName;
  return race.localizedNames[locale] ?? race.originalName;
}
