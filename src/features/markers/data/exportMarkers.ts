import { tCurrent, type MessageKey, type MessageParams } from '@/i18n';
import { collectExportExtras, type ExportExtras } from '@/lib/exportExtras';
import type { UserMarker } from '../model/marker';
import { useMarkersStore } from '../state/markersStore';
import { flushPending } from './persistence';

export const EXPORT_FORMAT = 'kenshi-map-markers';
export const EXPORT_SCHEMA_VERSION = 7;

export type MarkersExport = {
  format: typeof EXPORT_FORMAT;
  schemaVersion: typeof EXPORT_SCHEMA_VERSION;
  exportedAt: string;
  customFilters?: string[];
  customCategories?: string[];
  customStatuses: string[];
  locationAnnotations: unknown[];
  players: unknown[];
  factions: unknown[];
  customRaces?: unknown[];
  diplomacyRelations?: unknown[];
  markers: UserMarker[];
};

const REVOKE_DELAY_MS = 1000;

function exportedMarker(m: UserMarker): UserMarker {
  return {
    id: m.id,
    name: m.name,
    description: m.description,
    position: { u: m.position.u, v: m.position.v },
    shape: m.shape,
    color: m.color,
    size: m.size,
    category: m.category,
    status: m.status,
    icon: m.icon,
    iconColor: m.iconColor,
    tags: [...m.tags],
    ...(m.labelPosition !== undefined ? { labelPosition: m.labelPosition } : {}),
    ...(m.labelSize !== undefined ? { labelSize: m.labelSize } : {}),
    ...(m.labelColor !== undefined ? { labelColor: m.labelColor } : {}),
    ...(m.labelFont !== undefined ? { labelFont: m.labelFont } : {}),
    ...(m.ownerPlayerIds?.length ? { ownerPlayerIds: [...m.ownerPlayerIds] } : {}),
    ...(m.factionIds?.length ? { factionIds: [...m.factionIds] } : {}),
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
  };
}

function byCreation(a: UserMarker, b: UserMarker): number {
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
  if (a.id === b.id) return 0;
  return a.id < b.id ? -1 : 1;
}

export function buildExport(
  ms: readonly UserMarker[],
  now: Date = new Date(),
  customFilters: readonly string[] = [],
  extras: ExportExtras = {
    customStatuses: [],
    locationAnnotations: [],
    players: [],
    factions: [],
  },
  customCategories: readonly string[] = [],
): MarkersExport {
  return {
    format: EXPORT_FORMAT,
    schemaVersion: EXPORT_SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    ...(customFilters.length > 0 ? { customFilters: [...customFilters] } : {}),
    ...(customCategories.length > 0 ? { customCategories: [...customCategories] } : {}),
    customStatuses: [...extras.customStatuses],
    locationAnnotations: [...extras.locationAnnotations],
    players: [...extras.players],
    factions: [...extras.factions],
    ...(extras.customRaces?.length ? { customRaces: [...extras.customRaces] } : {}),
    ...(extras.diplomacyRelations?.length
      ? { diplomacyRelations: [...extras.diplomacyRelations] }
      : {}),
    markers: [...ms].sort(byCreation).map(exportedMarker),
  };
}

export type PersonalDataLists = {
  markers: readonly unknown[];
  customFilters?: readonly unknown[];
  customCategories?: readonly unknown[];
  customStatuses: readonly unknown[];
  locationAnnotations: readonly unknown[];
  players: readonly unknown[];
  factions: readonly unknown[];
  customRaces?: readonly unknown[];
  diplomacyRelations?: readonly unknown[];
};

export function hasPersonalData(data: PersonalDataLists): boolean {
  return (
    data.markers.length > 0 ||
    (data.customFilters?.length ?? 0) > 0 ||
    (data.customCategories?.length ?? 0) > 0 ||
    data.customStatuses.length > 0 ||
    data.locationAnnotations.length > 0 ||
    data.players.length > 0 ||
    data.factions.length > 0 ||
    (data.customRaces?.length ?? 0) > 0 ||
    (data.diplomacyRelations?.length ?? 0) > 0
  );
}

export function hasExportableData(): boolean {
  const { markers, customFilters, customCategories } = useMarkersStore.getState();
  return hasPersonalData({
    markers: Object.keys(markers),
    customFilters,
    customCategories,
    ...collectExportExtras(),
  });
}

export function exportFileName(
  now: Date,
  translate: (key: MessageKey, params?: MessageParams) => string = tCurrent,
): string {
  const year = String(now.getFullYear()).padStart(4, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return translate('export.fileName', { date: `${year}-${month}-${day}` });
}

export function downloadExport(file: MarkersExport, name: string): void {
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.hidden = true;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
  }
}

export async function exportCurrentMarkers(now: Date = new Date()): Promise<MarkersExport> {
  await flushPending();
  const { markers, customFilters, customCategories } = useMarkersStore.getState();
  const file = buildExport(
    Object.values(markers),
    now,
    customFilters,
    collectExportExtras(),
    customCategories,
  );
  downloadExport(file, exportFileName(now));
  return file;
}
