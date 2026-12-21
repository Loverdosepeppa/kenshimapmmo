import { contrastRatio } from '@/lib/color';
import { parseHexColor } from './fieldText';

// Valeurs des jetons `--ink` et `--sand` (src/styles/tokens.css, vérifiées par un test) : le calcul du
// contraste a besoin des composantes, que le CSS seul ne donne pas.
export const INK_HEX = '#1b1814';
export const SAND_HEX = '#d9c9a8';
export const MIN_OUTLINE_CONTRAST = 1.5;

export type MarkerOutline = 'ink' | 'sand';

export function markerOutline(fill: string): MarkerOutline {
  if (fill.toLowerCase() === 'transparent') return 'sand';
  const color = parseHexColor(fill);
  if (color === null) return 'ink';
  return contrastRatio(color, INK_HEX) < MIN_OUTLINE_CONTRAST ? 'sand' : 'ink';
}
