// Deux contrats pour un élément posé sur la carte :
// - map-interactive : capte le pointeur (marqueur déplaçable) ; exclu du pan et du pincement ;
// - map-clickable : cliquable mais traversé par le pan (lieu en lecture seule) ; ce n'est jamais
//   un clic de fond, donc il n'émet pas de clic de carte.
export const MAP_INTERACTIVE_CLASS = 'map-interactive';
export const MAP_CLICKABLE_CLASS = 'map-clickable';
export const MAP_PAN_EXCLUDED_CLASSES = [MAP_INTERACTIVE_CLASS];

export function isBackgroundTarget(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest(`.${MAP_INTERACTIVE_CLASS}, .${MAP_CLICKABLE_CLASS}`) === null
  );
}
export const CLICK_THRESHOLD_PX = 3;

type ScreenPoint = { x: number; y: number };

export type ClickTracker = {
  begin(point: ScreenPoint): void;
  move(point: ScreenPoint): void;
  end(point: ScreenPoint): boolean;
  cancel(): void;
};

export function createClickTracker(): ClickTracker {
  let start: ScreenPoint | null = null;
  let travelled = 0;

  const distanceFromStart = (point: ScreenPoint) =>
    start ? Math.hypot(point.x - start.x, point.y - start.y) : 0;

  return {
    begin(point) {
      start = point;
      travelled = 0;
    },
    move(point) {
      travelled = Math.max(travelled, distanceFromStart(point));
    },
    end(point) {
      if (!start) return false;
      const distance = Math.max(travelled, distanceFromStart(point));
      start = null;
      return distance < CLICK_THRESHOLD_PX;
    },
    cancel() {
      start = null;
    },
  };
}
