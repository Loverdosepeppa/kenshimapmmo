export const KEY_PAN_STEP_PX = 80;
export const KEY_PAN_SHIFT_FACTOR = 4;

export type MapKeyCommand =
  | { kind: 'pan'; dx: number; dy: number }
  | { kind: 'zoom'; direction: 'in' | 'out' }
  | { kind: 'fit' };

export type MapKeyEvent = {
  key: string;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
};

// Une flèche déplace la vue dans son sens : la carte, elle, glisse en sens inverse.
const ARROW_DIRECTIONS: Record<string, { x: number; y: number }> = {
  ArrowLeft: { x: 1, y: 0 },
  ArrowRight: { x: -1, y: 0 },
  ArrowUp: { x: 0, y: 1 },
  ArrowDown: { x: 0, y: -1 },
};

export function mapKeyCommand(event: MapKeyEvent): MapKeyCommand | null {
  if (event.ctrlKey || event.altKey || event.metaKey) return null;

  const arrow = ARROW_DIRECTIONS[event.key];
  if (arrow) {
    const step = KEY_PAN_STEP_PX * (event.shiftKey ? KEY_PAN_SHIFT_FACTOR : 1);
    return { kind: 'pan', dx: arrow.x * step, dy: arrow.y * step };
  }
  if (event.key === '+' || event.key === '=') return { kind: 'zoom', direction: 'in' };
  if (event.key === '-') return { kind: 'zoom', direction: 'out' };
  if (event.key === '0') return { kind: 'fit' };
  return null;
}
