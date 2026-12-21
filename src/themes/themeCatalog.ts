import rawCatalog from './catalog.json';
import {
  DEFAULT_FONT_ID,
  FONT_ZONE_CSS_VAR,
  FONT_ZONES,
  fontStackFor,
  type FontId,
  type FontZoneOverrides,
} from './fontCatalog';

export interface ThemeEntry {
  readonly id: string;
  readonly sourceFolder: number;
  readonly name: string;
  readonly author: string | null;
  readonly workshopId: string | null;
  readonly swatches: readonly [string, string, string, string];
  readonly selectionStyle: 'fill' | 'rail';
  readonly defaultFont: FontId;
  readonly isCustom?: boolean;
  readonly tokens: Readonly<Record<string, string>>;
}

export interface CustomThemeInput {
  id: string;
  name: string;
  ink: string;
  inkRaised: string;
  inkSurface: string;
  sand: string;
  ochre: string;
  rust: string;
  ruleStrong: string;
  radiusPx: number;
  panelOpacity: number;
  defaultFont: FontId;
}

export const THEME_CATALOG: readonly ThemeEntry[] = (
  [...rawCatalog.themes] as unknown as ThemeEntry[]
).sort((a, b) => a.sourceFolder - b.sourceFolder);

export const DEFAULT_THEME_ID = THEME_CATALOG[0]?.id ?? 'theme-0';

const BUILTIN_MAP = new Map<string, ThemeEntry>(THEME_CATALOG.map((t) => [t.id, t]));

function luminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0;
  const rgb = [0, 2, 4].map((i) => {
    const v = parseInt(clean.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * rgb[0]! + 0.7152 * rgb[1]! + 0.0722 * rgb[2]!;
}

export function contrastRatio(hexA: string, hexB: string): number {
  const la = luminance(hexA);
  const lb = luminance(hexB);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

export function buildCustomThemeEntry(input: CustomThemeInput): ThemeEntry {
  const rustContrast = luminance(input.rust) > 0.35 ? '#111111' : '#f8f5ea';
  const blur = input.panelOpacity < 0.96 ? 'blur(4px)' : 'none';
  return {
    id: input.id,
    sourceFolder: 900,
    name: input.name,
    author: null,
    workshopId: null,
    swatches: [input.ink, input.inkRaised, input.sand, input.rust],
    selectionStyle: 'fill',
    defaultFont: input.defaultFont,
    isCustom: true,
    tokens: {
      '--ink': input.ink,
      '--ink-raised': input.inkRaised,
      '--ink-surface': input.inkSurface,
      '--sand': input.sand,
      '--ochre': input.ochre,
      '--rust': input.rust,
      '--rust-contrast': rustContrast,
      '--rule': input.ruleStrong,
      '--rule-strong': input.ruleStrong,
      '--radius': `${Math.max(0, Math.min(12, Math.round(input.radiusPx)))}px`,
      '--panel-opacity': String(Math.max(0.65, Math.min(1, Number(input.panelOpacity.toFixed(2))))),
      '--density': 'normal',
      '--panel-width': '288px',
      '--border-style': 'solid',
      '--panel-texture': 'none',
      '--font-display-weight': '600',
      '--letter-spacing-heading': '0em',
      '--panel-backdrop-filter': blur,
      '--panel-frame': '1px solid var(--rule)',
      '--panel-edge-shadow': 'none',
      '--panel-texture-size': 'auto',
      '--panel-texture-band': '0px',
      '--panel-padding': '14px',
      '--control-gap': '8px',
      '--control-min-height': '32px',
    },
  };
}

export function allThemes(customThemes: readonly CustomThemeInput[] = []): ThemeEntry[] {
  return [...THEME_CATALOG, ...customThemes.map(buildCustomThemeEntry)];
}

export function getThemeById(
  id: string,
  customThemes: readonly CustomThemeInput[] = [],
): ThemeEntry {
  const builtin = BUILTIN_MAP.get(id);
  if (builtin) return builtin;
  const custom = customThemes.find((c) => c.id === id);
  if (custom) return buildCustomThemeEntry(custom);
  return THEME_CATALOG[0]!;
}

export function isKnownThemeId(
  id: string,
  customThemes: readonly CustomThemeInput[] = [],
): boolean {
  return BUILTIN_MAP.has(id) || customThemes.some((c) => c.id === id);
}

export function applyThemeToDocument(
  themeId: string,
  customThemes: readonly CustomThemeInput[] = [],
  fontOverrides?: FontZoneOverrides,
): void {
  if (typeof document === 'undefined') return;
  const theme = getThemeById(themeId, customThemes);
  const root = document.documentElement;
  root.dataset.theme = theme.id;
  root.dataset.selectionStyle = theme.selectionStyle;
  for (const [token, value] of Object.entries(theme.tokens)) {
    root.style.setProperty(token, value);
  }
  const baseFont = theme.defaultFont ?? DEFAULT_FONT_ID;
  root.style.setProperty('--font-figtree', fontStackFor(baseFont));
  for (const zone of FONT_ZONES) {
    const chosen = fontOverrides?.[zone] ?? baseFont;
    root.style.setProperty(FONT_ZONE_CSS_VAR[zone], fontStackFor(chosen, baseFont));
  }
}
