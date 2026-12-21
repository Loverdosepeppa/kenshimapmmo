import { parseHexColor } from './fieldText';

// Valeurs des jetons `--ink` et `--sand` (src/styles/tokens.css, vérifiées par un test) : le calcul du
// contraste a besoin des composantes, que le CSS seul ne donne pas.
export const INK_HEX = '#1b1814';
export const SAND_HEX = '#d9c9a8';
export const MIN_OUTLINE_CONTRAST = 1.5;

export type MarkerOutline = 'ink' | 'sand';

function linear(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

// Luminance relative WCAG d'une couleur `#rrggbb`.
export function relativeLuminance(hex: string): number {
  const r = linear(Number.parseInt(hex.slice(1, 3), 16));
  const g = linear(Number.parseInt(hex.slice(3, 5), 16));
  const b = linear(Number.parseInt(hex.slice(5, 7), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export function markerOutline(fill: string): MarkerOutline {
  if (fill.toLowerCase() === 'transparent') return 'sand';
  const color = parseHexColor(fill);
  if (color === null) return 'ink';
  return contrastRatio(color, INK_HEX) < MIN_OUTLINE_CONTRAST ? 'sand' : 'ink';
}
