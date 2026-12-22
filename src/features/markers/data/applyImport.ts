import { createLocalBackup } from '@/features/multiplayer/data/multiplayerPersistence';
import type { LocalBackup } from '@/features/multiplayer/model/multiplayer';
import { useMultiplayerStore } from '@/features/multiplayer/state/multiplayerStore';
import { useAnnotationsStore } from '@/features/user-annotations/state/annotationsStore';
import { useMarkersStore } from '../state/markersStore';
import { mergeMarkers, type ImportAnalysis } from './importMarkers';

export type ValidImport = Extract<ImportAnalysis, { ok: true }>;

export type ReplaceOutcome =
  { ok: true; evicted: LocalBackup[] } | { ok: false; backupFailed: true };

export function applyImportMerge(analysis: ValidImport): number {
  const { markers, upsertMany, hydrateCustomFilters, hydrateCustomCategories } =
    useMarkersStore.getState();
  const winners = mergeMarkers(markers, analysis.markers);
  if (winners.length > 0) upsertMany(winners);
  hydrateCustomFilters(analysis.customFilters);
  hydrateCustomCategories(analysis.customCategories);
  useAnnotationsStore
    .getState()
    .mergeFromImport(analysis.customStatuses, analysis.locationAnnotations);
  useMultiplayerStore
    .getState()
    .mergeFromImport(
      analysis.players,
      analysis.factions,
      analysis.customRaces,
      analysis.diplomacyRelations,
    );
  return winners.length;
}

/** Remplace toutes les données personnelles ; refuse sans sauvegarde préalable sauf si `withoutBackup`. */
export async function applyImportReplace(
  analysis: ValidImport,
  opts: { backupName: string; withoutBackup?: boolean; now?: Date },
): Promise<ReplaceOutcome> {
  let evicted: LocalBackup[] = [];
  if (!opts.withoutBackup) {
    const created = await createLocalBackup(opts.backupName, opts.now ?? new Date(), {
      automatic: true,
    }).catch(() => null);
    if (!created) return { ok: false, backupFailed: true };
    evicted = created.evicted;
  }
  const { replaceAll, replaceCustomFilters, replaceCustomCategories } = useMarkersStore.getState();
  replaceAll(analysis.markers);
  replaceCustomFilters(analysis.customFilters);
  replaceCustomCategories(analysis.customCategories);
  useAnnotationsStore
    .getState()
    .replaceFromImport(analysis.customStatuses, analysis.locationAnnotations);
  useMultiplayerStore
    .getState()
    .replaceFromImport(
      analysis.players,
      analysis.factions,
      analysis.customRaces,
      analysis.diplomacyRelations,
    );
  return { ok: true, evicted };
}
