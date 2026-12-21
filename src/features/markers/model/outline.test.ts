import { describe, expect, it } from 'vitest';
import { contrastRatio, relativeLuminance } from '@/lib/color';
import { INK_HEX, markerOutline, MIN_OUTLINE_CONTRAST, SAND_HEX } from './outline';
import { MARKER_ICON_PALETTE, MARKER_PALETTE } from './marker';

describe('relativeLuminance', () => {
  it('vaut 0 pour le noir et 1 pour le blanc', () => {
    expect(relativeLuminance('#000000')).toBe(0);
    expect(relativeLuminance('#ffffff')).toBeCloseTo(1, 10);
  });

  it('pondère les canaux selon WCAG', () => {
    expect(relativeLuminance('#ff0000')).toBeCloseTo(0.2126, 4);
    expect(relativeLuminance('#00ff00')).toBeCloseTo(0.7152, 4);
    expect(relativeLuminance('#0000ff')).toBeCloseTo(0.0722, 4);
  });
});

describe('contrastRatio', () => {
  it('vaut 21 entre noir et blanc, dans les deux sens', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
  });

  it('vaut 1 pour deux couleurs identiques', () => {
    expect(contrastRatio('#b4532a', '#b4532a')).toBe(1);
  });
});

describe('markerOutline', () => {
  it('expose le seuil de 1,5 et les jetons du thème', () => {
    expect(MIN_OUTLINE_CONTRAST).toBe(1.5);
    expect(INK_HEX).toBe('#1b1814');
    expect(SAND_HEX).toBe('#d9c9a8');
  });

  it("choisit le liseré sable quand le contraste avec l'encre est inférieur à 1,5", () => {
    expect(contrastRatio('#2b2620', INK_HEX)).toBeLessThan(MIN_OUTLINE_CONTRAST);
    expect(markerOutline('#2b2620')).toBe('sand');
    expect(markerOutline('#141414')).toBe('sand');
    expect(markerOutline(INK_HEX)).toBe('sand');
  });

  it("choisit le liseré encre quand le contraste avec l'encre atteint 1,5", () => {
    expect(contrastRatio('#f5f5f5', INK_HEX)).toBeGreaterThanOrEqual(MIN_OUTLINE_CONTRAST);
    expect(markerOutline('#f5f5f5')).toBe('ink');
    expect(markerOutline('#d94b3d')).toBe('ink');
    expect(markerOutline('#b4532a')).toBe('ink');
  });

  it('traite « transparent » comme sable, sans tenir compte de la casse', () => {
    expect(markerOutline('transparent')).toBe('sand');
    expect(markerOutline('TRANSPARENT')).toBe('sand');
  });

  it("revient à l'encre pour une valeur illisible", () => {
    expect(markerOutline('rouge')).toBe('ink');
    expect(markerOutline('#abc')).toBe('ink');
    expect(markerOutline('')).toBe('ink');
  });

  it('accepte les majuscules et les espaces autour de la couleur', () => {
    expect(markerOutline(' #2B2620 ')).toBe('sand');
    expect(markerOutline('#F5F5F5')).toBe('ink');
  });

  it('renvoie un liseré valide pour chaque couleur des palettes', () => {
    for (const color of [...MARKER_PALETTE, ...MARKER_ICON_PALETTE]) {
      expect(['ink', 'sand']).toContain(markerOutline(color));
    }
  });

  it('donne un liseré sable aux couleurs de palette les plus sombres, encre aux plus claires', () => {
    const sand = MARKER_PALETTE.filter((c) => markerOutline(c) === 'sand');
    expect(sand).toEqual(expect.arrayContaining(['#141414', '#2b2620', 'transparent']));
    expect(MARKER_PALETTE.filter((c) => markerOutline(c) === 'ink')).toEqual(
      expect.arrayContaining(['#f5f5f5', '#d9c9a8', '#d94b3d']),
    );
  });
});
