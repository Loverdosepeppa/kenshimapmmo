import { describe, expect, it } from 'vitest';
import { normalizedToScreen, type ViewTransform } from '@/map/coords';
import { labelBox, labelSide, LABEL_GAP, LABEL_OFFSET } from './labelSide';
import {
  centerOnPoint,
  clampView,
  isPointVisible,
  MAX_SCALE,
  minScaleFor,
  panView,
  pinFactor,
  PIN_FACTOR_STEPS,
  PIN_FULL_SCALE,
  PIN_MIN_FACTOR,
  pinHitFactor,
  pinVisualFactor,
  quantizePinFactor,
  recenterView,
  scaleByFactor,
  wheelDeltaPixels,
  wheelZoomScale,
  WHEEL_ZOOM_FACTOR,
  zoomAround,
} from './viewMath';

const BOUNDS = { minScale: 0.1, maxScale: 4 };
const FLAT: ViewTransform = { scale: 1, positionX: 0, positionY: 0 };

describe('pinFactor', () => {
  it('vaut 1 à partir de 30 % de zoom', () => {
    expect(pinFactor(PIN_FULL_SCALE, 0.05)).toBe(1);
    expect(pinFactor(2, 0.05)).toBe(1);
  });

  it("vaut 14/22 à l'échelle minimale", () => {
    expect(pinFactor(0.1, 0.1)).toBeCloseTo(PIN_MIN_FACTOR, 12);
    expect(PIN_MIN_FACTOR).toBeCloseTo(14 / 22, 12);
  });

  it('interpole linéairement entre les deux', () => {
    expect(pinFactor(0.2, 0.1)).toBeCloseTo((14 + 4) / 22, 12);
  });

  it("ne descend pas sous le minimum si l'échelle est inférieure à l'échelle minimale", () => {
    expect(pinFactor(0.01, 0.1)).toBeCloseTo(PIN_MIN_FACTOR, 12);
  });

  it("vaut 1 quand l'échelle minimale atteint déjà 30 %", () => {
    expect(pinFactor(0.3, 0.3)).toBe(1);
    expect(pinFactor(0.2, 0.5)).toBe(1);
  });

  it.each([NaN, Infinity, -Infinity])('vaut 1 pour une valeur non finie (%s)', (bad) => {
    expect(pinFactor(bad, 0.1)).toBe(1);
    expect(pinFactor(0.2, bad)).toBe(1);
  });

  it('est croissant avec le zoom', () => {
    let previous = 0;
    for (let scale = 0.1; scale <= 0.35; scale += 0.01) {
      const factor = pinFactor(scale, 0.1);
      expect(factor).toBeGreaterThanOrEqual(previous);
      previous = factor;
    }
  });
});

describe('quantizePinFactor', () => {
  it('conserve exactement les bornes', () => {
    expect(quantizePinFactor(PIN_MIN_FACTOR)).toBe(PIN_MIN_FACTOR);
    expect(quantizePinFactor(0)).toBe(PIN_MIN_FACTOR);
    expect(quantizePinFactor(1)).toBe(1);
    expect(quantizePinFactor(7)).toBe(1);
  });

  it('arrondit au pas de 1/48', () => {
    expect(PIN_FACTOR_STEPS).toBe(48);
    expect(quantizePinFactor(18 / 22)).toBe(39 / 48);
    const value = quantizePinFactor(0.9);
    expect(Math.abs(value * 48 - Math.round(value * 48))).toBeLessThan(1e-9);
  });

  it('absorbe les petites variations (peu de valeurs distinctes)', () => {
    const values = new Set<number>();
    for (let scale = 0.1; scale <= 0.3; scale += 0.001) {
      values.add(quantizePinFactor(pinFactor(scale, 0.1)));
    }
    expect(values.size).toBeLessThanOrEqual(20);
  });
});

describe('pinHitFactor / pinVisualFactor', () => {
  it('ne descend jamais sous 16/22 pour la zone cliquable', () => {
    expect(pinHitFactor(PIN_MIN_FACTOR)).toBeCloseTo(16 / 22, 12);
    expect(pinHitFactor(0.1)).toBeCloseTo(16 / 22, 12);
  });

  it('suit le facteur quand il dépasse le plancher', () => {
    expect(pinHitFactor(0.9)).toBe(0.9);
    expect(pinHitFactor(1)).toBe(1);
  });

  it('calcule le rapport visuel / cliquable', () => {
    expect(pinVisualFactor(1)).toBe(1);
    expect(pinVisualFactor(PIN_MIN_FACTOR)).toBeCloseTo(14 / 16, 12);
    expect(pinVisualFactor(PIN_MIN_FACTOR)).toBeLessThan(1);
  });
});

describe('labelBox / labelSide', () => {
  const pin = { x: 100, y: 100 };
  const label = { width: 40, height: 10 };
  const bounds = { left: 0, top: 0, right: 300, bottom: 200 };

  it("place l'étiquette à droite ou à gauche du pin, centrée verticalement", () => {
    expect(labelBox(pin, label, 'right')).toEqual({
      left: 100 + LABEL_OFFSET,
      right: 100 + LABEL_OFFSET + 40,
      top: 95,
      bottom: 105,
    });
    expect(labelBox(pin, label, 'left')).toEqual({
      left: 100 - LABEL_OFFSET - 40,
      right: 100 - LABEL_OFFSET,
      top: 95,
      bottom: 105,
    });
  });

  it('préfère la droite quand elle tient', () => {
    expect(labelSide(pin, label, bounds, [])).toBe('right');
  });

  it('passe à gauche près du bord droit', () => {
    expect(labelSide({ x: 280, y: 100 }, label, bounds, [])).toBe('left');
  });

  it('respecte la marge de sécurité avec le bord', () => {
    const edge = bounds.right - LABEL_GAP - LABEL_OFFSET - label.width;
    expect(labelSide({ x: edge, y: 100 }, label, bounds, [])).toBe('right');
    expect(labelSide({ x: edge + 1, y: 100 }, label, bounds, [])).toBe('left');
  });

  it('passe à gauche quand un obstacle recouvre la droite', () => {
    const avoid = [{ left: 120, top: 90, right: 160, bottom: 110 }];
    expect(labelSide(pin, label, bounds, avoid)).toBe('left');
  });

  it('ignore un obstacle qui ne touche pas la boîte', () => {
    const avoid = [{ left: 120, top: 150, right: 160, bottom: 170 }];
    expect(labelSide(pin, label, bounds, avoid)).toBe('right');
  });

  it('retombe sur la droite quand aucun côté ne convient', () => {
    const narrow = { left: 0, top: 0, right: 50, bottom: 200 };
    expect(labelSide({ x: 25, y: 100 }, label, narrow, [])).toBe('right');
    const blocked = [
      { left: 120, top: 90, right: 160, bottom: 110 },
      { left: 40, top: 90, right: 90, bottom: 110 },
    ];
    expect(labelSide(pin, label, bounds, blocked)).toBe('right');
  });
});

describe('minScaleFor', () => {
  it("ajuste l'image entière dans la zone", () => {
    expect(minScaleFor({ width: 1000, height: 500 }, { width: 4000, height: 4000 })).toBe(0.125);
  });

  it('plafonne à MAX_SCALE et plancher à 0,01', () => {
    expect(minScaleFor({ width: 1e5, height: 1e5 }, { width: 100, height: 100 })).toBe(MAX_SCALE);
    expect(minScaleFor({ width: 10, height: 10 }, { width: 4096, height: 4096 })).toBe(0.01);
  });

  it('retombe sur le plancher pour une zone invalide', () => {
    expect(minScaleFor({ width: 0, height: 0 }, { width: 4096, height: 4096 })).toBe(0.01);
    expect(minScaleFor({ width: NaN, height: 10 }, { width: 4096, height: 4096 })).toBe(0.01);
  });
});

describe('molette et facteurs de zoom', () => {
  it('convertit les deltas selon deltaMode', () => {
    expect(wheelDeltaPixels({ deltaY: 3, deltaMode: 0 }, 800)).toBe(3);
    expect(wheelDeltaPixels({ deltaY: 3, deltaMode: 1 }, 800)).toBe(48);
    expect(wheelDeltaPixels({ deltaY: 2, deltaMode: 2 }, 800)).toBe(1600);
  });

  it('applique 1,2 par cran de 100 px', () => {
    expect(WHEEL_ZOOM_FACTOR).toBe(1.2);
    expect(wheelZoomScale(1, -100, BOUNDS)).toBeCloseTo(1.2, 12);
    expect(wheelZoomScale(1, 100, BOUNDS)).toBeCloseTo(1 / 1.2, 12);
    expect(wheelZoomScale(1, 0, BOUNDS)).toBe(1);
  });

  it("borne l'échelle", () => {
    expect(wheelZoomScale(3.9, -100, BOUNDS)).toBe(4);
    expect(wheelZoomScale(0.11, 100, BOUNDS)).toBe(0.1);
    expect(scaleByFactor(1, 100, BOUNDS)).toBe(4);
    expect(scaleByFactor(1, 0.0001, BOUNDS)).toBe(0.1);
    expect(scaleByFactor(1, 2, BOUNDS)).toBe(2);
  });
});

describe('clampView', () => {
  const zone = { width: 1000, height: 1000 };

  it('centre un contenu plus petit que la zone', () => {
    const view = clampView({ scale: 1, positionX: 700, positionY: -50 }, zone, {
      width: 400,
      height: 200,
    });
    expect(view).toEqual({ scale: 1, positionX: 300, positionY: 400 });
  });

  it("empêche de sortir de l'image quand elle est plus grande", () => {
    const content = { width: 3000, height: 3000 };
    expect(clampView({ ...FLAT, positionX: 50, positionY: 50 }, zone, content)).toEqual(FLAT);
    expect(clampView({ ...FLAT, positionX: -9999, positionY: -9999 }, zone, content)).toEqual({
      scale: 1,
      positionX: -2000,
      positionY: -2000,
    });
    expect(clampView({ ...FLAT, positionX: -100, positionY: -300 }, zone, content)).toEqual({
      scale: 1,
      positionX: -100,
      positionY: -300,
    });
  });

  it('multiplie le contenu par le zoom', () => {
    const view = clampView({ scale: 2, positionX: -9999, positionY: 0 }, zone, {
      width: 1500,
      height: 1500,
    });
    expect(view.positionX).toBe(-2000);
  });

  it('tient compte des marges (panneaux) de chaque côté', () => {
    const content = { width: 2000, height: 2000 };
    const insets = { left: 100, right: 50 };
    expect(clampView({ ...FLAT, positionX: 200 }, zone, content, insets).positionX).toBe(100);
    expect(clampView({ ...FLAT, positionX: -5000 }, zone, content, insets).positionX).toBe(-1050);
  });

  it('ne modifie pas la vue donnée', () => {
    const view = { scale: 1, positionX: 99999, positionY: 99999 };
    clampView(view, zone, { width: 3000, height: 3000 });
    expect(view).toEqual({ scale: 1, positionX: 99999, positionY: 99999 });
  });
});

describe('panView', () => {
  const zone = { width: 1000, height: 1000 };
  const content = { width: 3000, height: 3000 };

  it('déplace puis borne la vue', () => {
    const view = panView(
      { scale: 1, positionX: -100, positionY: -100 },
      { x: -50, y: 200 },
      zone,
      content,
    );
    expect(view).toEqual({ scale: 1, positionX: -150, positionY: 0 });
  });
});

describe('zoomAround', () => {
  const zone = { width: 1000, height: 1000 };
  const content = { width: 2000, height: 2000 };

  it("garde le point sous l'ancre immobile", () => {
    const anchor = { x: 500, y: 500 };
    const next = zoomAround(FLAT, 2, anchor, zone, content);
    expect(next).toEqual({ scale: 2, positionX: -500, positionY: -500 });
    const screen = normalizedToScreen({ u: 0.25, v: 0.25 }, next, { left: 0, top: 0 }, content);
    expect(screen.x).toBeCloseTo(500, 9);
    expect(screen.y).toBeCloseTo(500, 9);
  });

  it('reste dans les bornes du contenu', () => {
    const next = zoomAround(FLAT, 2, { x: 0, y: 0 }, zone, content);
    expect(next.positionX).toBe(0);
    expect(next.positionY).toBe(0);
  });
});

describe('recenterView', () => {
  it('garde le même point au centre quand la zone change de taille', () => {
    const view = { scale: 1, positionX: -250, positionY: -250 };
    const content = { width: 4000, height: 4000 };
    const next = recenterView(
      view,
      { width: 1000, height: 1000 },
      { width: 500, height: 500 },
      content,
    );
    expect(next).toEqual({ scale: 1, positionX: -500, positionY: -500 });
  });
});

describe('centerOnPoint', () => {
  const zone = { width: 1000, height: 800 };
  const content = { width: 4000, height: 4000 };

  it('centre le point dans la zone', () => {
    expect(centerOnPoint({ u: 0.5, v: 0.5 }, 1, zone, content)).toEqual({
      scale: 1,
      positionX: -1500,
      positionY: -1600,
    });
  });

  it('centre dans la zone non recouverte par un panneau', () => {
    const view = centerOnPoint({ u: 0.5, v: 0.5 }, 1, zone, content, { left: 200 });
    expect(view.positionX).toBe(-1400);
  });

  it("borne la vue près d'un coin", () => {
    expect(centerOnPoint({ u: 0, v: 0 }, 1, zone, content)).toEqual({
      scale: 1,
      positionX: 0,
      positionY: 0,
    });
  });
});

describe('isPointVisible', () => {
  const zone = { width: 1000, height: 1000 };
  const content = { width: 2000, height: 2000 };

  it('détecte un point à l’écran ou hors écran', () => {
    expect(isPointVisible({ u: 0.25, v: 0.25 }, FLAT, zone, content)).toBe(true);
    expect(isPointVisible({ u: 0.75, v: 0.25 }, FLAT, zone, content)).toBe(false);
  });

  it('exclut les zones recouvertes par les panneaux', () => {
    expect(isPointVisible({ u: 0.25, v: 0.25 }, FLAT, zone, content, { left: 600 })).toBe(false);
  });

  it('applique une marge intérieure', () => {
    const edge = { u: 0.0025, v: 0.25 };
    expect(isPointVisible(edge, FLAT, zone, content, {}, 0)).toBe(true);
    expect(isPointVisible(edge, FLAT, zone, content, {}, 10)).toBe(false);
  });
});
