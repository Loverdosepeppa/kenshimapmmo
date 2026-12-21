import rawCatalog from './catalog.json';

export interface ThemeEntry {
  readonly id: string;
  readonly sourceFolder: number;
  readonly name: string;
  readonly author: string | null;
  readonly workshopId: string | null;
  readonly swatches: readonly [string, string, string, string];
  readonly selectionStyle: 'fill' | 'rail';
  readonly tokens: Readonly<Record<string, string>>;
}

export const THEME_CATALOG: readonly ThemeEntry[] = [...(rawCatalog.themes as unknown as ThemeEntry[])].sort(
  (a, b) => a.sourceFolder - b.sourceFolder,
);

export const DEFAULT_THEME_ID = THEME_CATALOG[0]?.id ?? 'theme-0';

const THEME_MAP = new Map<string, ThemeEntry>(THEME_CATALOG.map((t) => [t.id, t]));

export function getThemeById(id: string): ThemeEntry {
  return THEME_MAP.get(id) ?? THEME_CATALOG[0]!;
}

export function isKnownThemeId(id: string): boolean {
  return THEME_MAP.has(id);
}

export function applyThemeToDocument(themeId: string): void {
  if (typeof document === 'undefined') return;
  const theme = getThemeById(themeId);
  const root = document.documentElement;
  root.dataset.theme = theme.id;
  root.dataset.selectionStyle = theme.selectionStyle;
  for (const [token, value] of Object.entries(theme.tokens)) {
    root.style.setProperty(token, value);
  }
}
