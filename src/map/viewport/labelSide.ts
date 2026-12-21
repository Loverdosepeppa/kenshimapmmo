export type Box = { left: number; top: number; right: number; bottom: number };
export type LabelSide = 'right' | 'left';

type Point = { x: number; y: number };
type LabelSize = { width: number; height: number };

export const LABEL_OFFSET = 15;
export const LABEL_GAP = 4;

export function labelBox(pin: Point, label: LabelSize, side: LabelSide): Box {
  const left = side === 'right' ? pin.x + LABEL_OFFSET : pin.x - LABEL_OFFSET - label.width;
  return {
    left,
    right: left + label.width,
    top: pin.y - label.height / 2,
    bottom: pin.y + label.height / 2,
  };
}

function intersects(a: Box, b: Box): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function fits(box: Box, bounds: Box, avoid: readonly Box[]): boolean {
  return (
    box.left >= bounds.left + LABEL_GAP &&
    box.right <= bounds.right - LABEL_GAP &&
    !avoid.some((zone) => intersects(box, zone))
  );
}

export function labelSide(
  pin: Point,
  label: LabelSize,
  bounds: Box,
  avoid: readonly Box[],
): LabelSide {
  if (fits(labelBox(pin, label, 'right'), bounds, avoid)) return 'right';
  return fits(labelBox(pin, label, 'left'), bounds, avoid) ? 'left' : 'right';
}
