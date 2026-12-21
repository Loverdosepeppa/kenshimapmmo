export const FONT_ZONES = [
  'headings',
  'controls',
  'lists',
  'status',
  'cityLabels',
  'markerLabels',
] as const;

export type FontZoneId = (typeof FONT_ZONES)[number];

export const FONT_ZONE_CSS_VAR: Record<FontZoneId, string> = {
  headings: '--font-headings',
  controls: '--font-controls',
  lists: '--font-lists',
  status: '--font-status',
  cityLabels: '--font-city-labels',
  markerLabels: '--font-marker-labels',
};

export interface FontOption {
  readonly id: FontId;
  readonly name: string;
  readonly stack: string;
}

export const FONT_CATALOG = [
  {
    id: 'figtree',
    name: 'Figtree',
    stack: "'Figtree', 'Noto Sans', system-ui, sans-serif",
  },
  {
    id: 'exo-2',
    name: 'Exo 2 (Kenshi)',
    stack: "'Exo 2', 'Noto Sans', system-ui, sans-serif",
  },
  {
    id: 'noto-sans',
    name: 'Noto Sans',
    stack: "'Noto Sans', system-ui, sans-serif",
  },
  {
    id: 'noto-serif',
    name: 'Noto Serif',
    stack: "'Noto Serif', Georgia, serif",
  },
  {
    id: 'pt-sans-narrow',
    name: 'PT Sans Narrow',
    stack: "'PT Sans Narrow', 'Noto Sans', system-ui, sans-serif",
  },
  {
    id: 'jetbrains-mono',
    name: 'JetBrains Mono',
    stack: "'JetBrains Mono', ui-monospace, monospace",
  },
] as const;

export type FontId = (typeof FONT_CATALOG)[number]['id'];

export const DEFAULT_FONT_ID: FontId = 'figtree';

const FONT_MAP = new Map<string, FontOption>(FONT_CATALOG.map((f) => [f.id, f]));

export function isKnownFontId(id: string): id is FontId {
  return FONT_MAP.has(id);
}

export function fontStackFor(
  id: FontId | null | undefined,
  fallback: FontId = DEFAULT_FONT_ID,
): string {
  return (id ? FONT_MAP.get(id) : undefined)?.stack ?? FONT_MAP.get(fallback)!.stack;
}

export type FontZoneOverrides = Record<FontZoneId, FontId | null>;

export function emptyFontOverrides(): FontZoneOverrides {
  return {
    headings: null,
    controls: null,
    lists: null,
    status: null,
    cityLabels: null,
    markerLabels: null,
  };
}
