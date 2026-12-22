import {
  fromGameFactionKey,
  GAME_FACTIONS,
  getGameFaction,
  toGameFactionKey,
} from '@/data/game/gameFactions';
import { diplomacyRelationId, type DiplomacyRelation, type DiplomacyStance } from './multiplayer';

export type EffectiveRelation = {
  fromFactionId: string;
  toFactionId: string;
  stance: DiplomacyStance;
  source: 'canonical' | 'override' | 'custom';
  canonicalStance?: DiplomacyStance;
};

type DiplomacyOverrides =
  readonly DiplomacyRelation[] | Readonly<Record<string, DiplomacyRelation>>;

function canonicalRelations(fromFactionId: string) {
  const stringId = fromGameFactionKey(fromFactionId);
  return stringId === null ? [] : (getGameFaction(stringId)?.defaultRelations ?? []);
}

export function getCanonicalStance(
  fromFactionId: string,
  toFactionId: string,
): DiplomacyStance | undefined {
  const toStringId = fromGameFactionKey(toFactionId);
  return canonicalRelations(fromFactionId).find((rel) => rel.toStringId === toStringId)?.stance;
}

function findOverride(
  fromFactionId: string,
  toFactionId: string,
  overrides: DiplomacyOverrides,
): DiplomacyRelation | undefined {
  if (Array.isArray(overrides)) {
    return overrides.findLast(
      (rel) => rel.fromFactionId === fromFactionId && rel.toFactionId === toFactionId,
    );
  }
  const record = overrides as Readonly<Record<string, DiplomacyRelation>>;
  const id = diplomacyRelationId(fromFactionId, toFactionId);
  const relation = Object.hasOwn(record, id) ? record[id] : undefined;
  return relation?.fromFactionId === fromFactionId && relation.toFactionId === toFactionId
    ? relation
    : undefined;
}

export function hasCanonicalOverride(
  fromFactionId: string,
  toFactionId: string,
  overrides: DiplomacyOverrides,
): boolean {
  return (
    getCanonicalStance(fromFactionId, toFactionId) !== undefined &&
    findOverride(fromFactionId, toFactionId, overrides) !== undefined
  );
}

export function getEffectiveStance(
  fromFactionId: string,
  toFactionId: string,
  overrides: DiplomacyOverrides,
): DiplomacyStance {
  return (
    findOverride(fromFactionId, toFactionId, overrides)?.stance ??
    getCanonicalStance(fromFactionId, toFactionId) ??
    'neutral'
  );
}

function effectiveRelation(
  fromFactionId: string,
  toFactionId: string,
  canonicalStance: DiplomacyStance | undefined,
  override: DiplomacyRelation | undefined,
): EffectiveRelation | null {
  const stance = override?.stance ?? canonicalStance;
  if (stance === undefined || stance === 'neutral') return null;
  return {
    fromFactionId,
    toFactionId,
    stance,
    source: override ? (canonicalStance ? 'override' : 'custom') : 'canonical',
    ...(override && canonicalStance ? { canonicalStance } : {}),
  };
}

export function resolveOutgoingRelations(
  fromFactionId: string,
  overrides: DiplomacyOverrides,
  knownFactionIds?: Iterable<string>,
): EffectiveRelation[] {
  const known = knownFactionIds === undefined ? null : new Set(knownFactionIds);
  const canonical = new Map(
    canonicalRelations(fromFactionId).map((rel) => [toGameFactionKey(rel.toStringId), rel.stance]),
  );
  const local = new Map<string, DiplomacyRelation>();
  for (const relation of Object.values(overrides)) {
    if (relation.fromFactionId === fromFactionId) local.set(relation.toFactionId, relation);
  }
  const result: EffectiveRelation[] = [];
  for (const toFactionId of new Set([...canonical.keys(), ...local.keys()])) {
    if (known && !known.has(toFactionId)) continue;
    const relation = effectiveRelation(
      fromFactionId,
      toFactionId,
      canonical.get(toFactionId),
      local.get(toFactionId),
    );
    if (relation) result.push(relation);
  }
  return result;
}

export function resolveIncomingRelations(
  toFactionId: string,
  overrides: DiplomacyOverrides,
  allMmoFactionIds: Iterable<string>,
): EffectiveRelation[] {
  const local = new Map<string, DiplomacyRelation>();
  for (const relation of Object.values(overrides)) {
    if (relation.toFactionId === toFactionId) local.set(relation.fromFactionId, relation);
  }
  const result: EffectiveRelation[] = [];
  for (const fromFactionId of new Set([
    ...allMmoFactionIds,
    ...GAME_FACTIONS.map(({ stringId }) => toGameFactionKey(stringId)),
  ])) {
    const relation = effectiveRelation(
      fromFactionId,
      toFactionId,
      getCanonicalStance(fromFactionId, toFactionId),
      local.get(fromFactionId),
    );
    if (relation) result.push(relation);
  }
  return result;
}
