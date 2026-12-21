export const WORLD_MIN = -147456;
export const WORLD_MAX = 147455;
export const WORLD_SIZE = 294912;

export type WorldFrame = { xMin: number; zMin: number; width: number; height: number };

export const MAP_WORLD_FRAME: WorldFrame = {
  xMin: WORLD_MIN,
  zMin: WORLD_MIN,
  width: WORLD_SIZE,
  height: WORLD_SIZE,
};
