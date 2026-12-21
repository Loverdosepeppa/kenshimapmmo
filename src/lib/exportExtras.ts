export type ExportExtras = {
  customStatuses: string[];
  locationAnnotations: unknown[];
  players: unknown[];
  factions: unknown[];
};

export type ExportExtrasProvider = () => ExportExtras;

const EMPTY: ExportExtras = {
  customStatuses: [],
  locationAnnotations: [],
  players: [],
  factions: [],
};

let provider: ExportExtrasProvider | null = null;

export function registerExportExtras(next: ExportExtrasProvider | null): void {
  provider = next;
}

export function collectExportExtras(): ExportExtras {
  return provider ? provider() : { ...EMPTY };
}
