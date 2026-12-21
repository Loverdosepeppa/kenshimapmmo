const HEX6 = /^#?([0-9a-f]{6})$/i;

function linear(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

/** Luminance relative WCAG 2 d'une couleur `#rrggbb` ; 0 pour une valeur d'un autre format. */
export function relativeLuminance(hex: string): number {
  const clean = HEX6.exec(hex)?.[1];
  if (!clean) return 0;
  const r = linear(Number.parseInt(clean.slice(0, 2), 16));
  const g = linear(Number.parseInt(clean.slice(2, 4), 16));
  const b = linear(Number.parseInt(clean.slice(4, 6), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
