import { describe, expect, it } from 'vitest';
import { MAP_WORLD_FRAME, WORLD_MAX, WORLD_MIN, WORLD_SIZE } from './calibration';
import {
  clampNormalized,
  contentToNormalized,
  fitScale,
  isNormalizedPoint,
  normalizedToContent,
  normalizedToScreen,
  normalizedToWorld,
  screenToNormalized,
  worldToNormalized,
  type ViewTransform,
} from './coords';

const SIZE = { width: 4096, height: 2048 };
const ORIGIN = { left: 100, top: 50 };
const VIEW: ViewTransform = { scale: 0.5, positionX: -200, positionY: 30 };

describe('calibration du monde', () => {
  it('couvre un carré de 294 912 unités', () => {
    expect(WORLD_SIZE).toBe(294912);
    expect(WORLD_MAX - WORLD_MIN + 1).toBe(WORLD_SIZE);
    expect(MAP_WORLD_FRAME).toEqual({
      xMin: WORLD_MIN,
      zMin: WORLD_MIN,
      width: WORLD_SIZE,
      height: WORLD_SIZE,
    });
  });
});

describe('worldToNormalized', () => {
  it('place le coin minimum en (0, 0)', () => {
    expect(worldToNormalized({ x: WORLD_MIN, z: WORLD_MIN })).toEqual({ u: 0, v: 0 });
  });

  it("place l'origine du monde au centre de l'image", () => {
    expect(worldToNormalized({ x: 0, z: 0 })).toEqual({ u: 0.5, v: 0.5 });
  });

  it('place le coin maximum juste avant 1', () => {
    const p = worldToNormalized({ x: WORLD_MAX, z: WORLD_MAX });
    expect(p.u).toBeCloseTo(1, 5);
    expect(p.v).toBeLessThan(1);
  });

  it('garde x vers la droite (u) et z vers le bas (v)', () => {
    const p = worldToNormalized({ x: WORLD_SIZE / 4, z: -WORLD_SIZE / 4 });
    expect(p.u).toBeCloseTo(0.75, 10);
    expect(p.v).toBeCloseTo(0.25, 10);
  });

  it('accepte un cadre personnalisé', () => {
    const frame = { xMin: 100, zMin: 200, width: 50, height: 100 };
    expect(worldToNormalized({ x: 125, z: 250 }, frame)).toEqual({ u: 0.5, v: 0.5 });
  });

  it.each([NaN, Infinity, -Infinity])('refuse la coordonnée non finie %s', (bad) => {
    expect(() => worldToNormalized({ x: bad, z: 0 })).toThrow(RangeError);
    expect(() => worldToNormalized({ x: 0, z: bad })).toThrow(RangeError);
  });

  it.each([
    { xMin: 0, zMin: 0, width: 0, height: 10 },
    { xMin: 0, zMin: 0, width: 10, height: -1 },
    { xMin: 0, zMin: 0, width: NaN, height: 10 },
    { xMin: Infinity, zMin: 0, width: 10, height: 10 },
    { xMin: 0, zMin: NaN, width: 10, height: 10 },
  ])('refuse le cadre invalide %j', (frame) => {
    expect(() => worldToNormalized({ x: 0, z: 0 }, frame)).toThrow(RangeError);
  });
});

describe('normalizedToWorld', () => {
  it('est la réciproque de worldToNormalized', () => {
    const world = { x: 12345.5, z: -98765.25 };
    const back = normalizedToWorld(worldToNormalized(world));
    expect(back.x).toBeCloseTo(world.x, 6);
    expect(back.z).toBeCloseTo(world.z, 6);
  });

  it('refuse les coordonnées non finies', () => {
    expect(() => normalizedToWorld({ u: NaN, v: 0 })).toThrow(RangeError);
    expect(() => normalizedToWorld({ u: 0, v: Infinity })).toThrow(RangeError);
  });
});

describe('normalizedToContent / contentToNormalized', () => {
  it("multiplie par les dimensions de l'image", () => {
    expect(normalizedToContent({ u: 0.25, v: 0.5 }, SIZE)).toEqual({ x: 1024, y: 1024 });
  });

  it('est inversible', () => {
    const p = { u: 0.123, v: 0.987 };
    const back = contentToNormalized(normalizedToContent(p, SIZE), SIZE);
    expect(back.u).toBeCloseTo(p.u, 12);
    expect(back.v).toBeCloseTo(p.v, 12);
  });

  it('place les coins aux dimensions exactes', () => {
    expect(normalizedToContent({ u: 1, v: 1 }, SIZE)).toEqual({ x: 4096, y: 2048 });
    expect(contentToNormalized({ x: 0, y: 0 }, SIZE)).toEqual({ u: 0, v: 0 });
  });
});

describe('screenToNormalized / normalizedToScreen', () => {
  it('tient compte du décalage, de la position et du zoom', () => {
    const screen = normalizedToScreen({ u: 0.5, v: 0.25 }, VIEW, ORIGIN, SIZE);
    expect(screen).toEqual({ x: 100 - 200 + 2048 * 0.5, y: 50 + 30 + 512 * 0.5 });
  });

  it('est inversible dans les deux sens', () => {
    const p = { u: 0.31, v: 0.77 };
    const back = screenToNormalized(normalizedToScreen(p, VIEW, ORIGIN, SIZE), VIEW, ORIGIN, SIZE);
    expect(back.u).toBeCloseTo(p.u, 10);
    expect(back.v).toBeCloseTo(p.v, 10);
  });

  it("retrouve l'origine du contenu au coin de la vue", () => {
    const corner = { x: ORIGIN.left + VIEW.positionX, y: ORIGIN.top + VIEW.positionY };
    expect(screenToNormalized(corner, VIEW, ORIGIN, SIZE)).toEqual({ u: 0, v: 0 });
  });

  it('autorise les points hors image (valeurs hors [0, 1])', () => {
    const p = screenToNormalized({ x: 0, y: 0 }, VIEW, ORIGIN, SIZE);
    expect(p.u).toBeLessThan(0.5);
    expect(isNormalizedPoint(p)).toBe(p.u >= 0 && p.v >= 0);
  });
});

describe('fitScale', () => {
  it("retient le plus petit rapport pour que l'image tienne entière", () => {
    expect(fitScale({ width: 1000, height: 500 }, { width: 4000, height: 4000 })).toBe(0.125);
    expect(fitScale({ width: 400, height: 4000 }, { width: 2000, height: 2000 })).toBe(0.2);
  });

  it('peut dépasser 1 quand le conteneur est plus grand', () => {
    expect(fitScale({ width: 800, height: 800 }, { width: 400, height: 400 })).toBe(2);
  });

  it.each([
    [
      { width: 0, height: 10 },
      { width: 10, height: 10 },
    ],
    [
      { width: 10, height: -1 },
      { width: 10, height: 10 },
    ],
    [
      { width: 10, height: 10 },
      { width: 0, height: 10 },
    ],
    [
      { width: 10, height: 10 },
      { width: NaN, height: 10 },
    ],
    [
      { width: Infinity, height: 10 },
      { width: 10, height: 10 },
    ],
  ])('refuse les dimensions invalides %j / %j', (container, image) => {
    expect(() => fitScale(container, image)).toThrow(RangeError);
  });
});

describe('isNormalizedPoint', () => {
  it.each([
    { u: 0, v: 0 },
    { u: 1, v: 1 },
    { u: 0.5, v: 0.25 },
  ])('accepte %j', (p) => {
    expect(isNormalizedPoint(p)).toBe(true);
  });

  it.each([
    null,
    undefined,
    42,
    'x',
    {},
    { u: 0.5 },
    { u: '0.5', v: 0.5 },
    { u: -0.001, v: 0.5 },
    { u: 0.5, v: 1.001 },
    { u: NaN, v: 0.5 },
    { u: 0.5, v: Infinity },
  ])('refuse %j', (p) => {
    expect(isNormalizedPoint(p)).toBe(false);
  });
});

describe('clampNormalized', () => {
  it('ramène les valeurs dans [0, 1]', () => {
    expect(clampNormalized({ u: -3, v: 7 })).toEqual({ u: 0, v: 1 });
    expect(clampNormalized({ u: 0.4, v: 0.6 })).toEqual({ u: 0.4, v: 0.6 });
  });

  it('refuse les valeurs non finies', () => {
    expect(() => clampNormalized({ u: NaN, v: 0 })).toThrow(RangeError);
    expect(() => clampNormalized({ u: 0, v: -Infinity })).toThrow(RangeError);
  });
});
