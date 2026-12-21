import type { CSSProperties } from 'react';
import { TRANSPARENT } from '../model/marker';

const CHECKERBOARD: CSSProperties = {
  backgroundImage: 'repeating-conic-gradient(var(--ink) 0% 25%, var(--sand) 0% 50%)',
  backgroundSize: '8px 8px',
};

export function swatchStyle(color: string): CSSProperties {
  return color === TRANSPARENT ? CHECKERBOARD : { backgroundColor: color };
}
