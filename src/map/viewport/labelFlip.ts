import {
  normalizedToScreen,
  type NormalizedPoint,
  type Size,
  type ViewTransform,
} from '@/map/coords';
import { labelSide, type Box, type LabelSide } from '@/map/viewport/labelSide';

export type LabelContext = { content: Size; bounds: Box; avoid: readonly Box[] };

type Entry = {
  element: HTMLElement;
  position: NormalizedPoint;
  size: Size | null;
  side: LabelSide;
};

const entries = new Set<Entry>();
let context: LabelContext | null = null;
let view: ViewTransform | null = null;

function measure(entry: Entry): Size {
  entry.size ??= { width: entry.element.offsetWidth, height: entry.element.offsetHeight };
  return entry.size;
}

function apply(entry: Entry): void {
  if (!context || !view) return;
  const point = normalizedToScreen(entry.position, view, { left: 0, top: 0 }, context.content);
  const side = labelSide(point, measure(entry), context.bounds, context.avoid);
  if (side === entry.side) return;
  entry.side = side;
  if (side === 'left') entry.element.setAttribute('data-side', 'left');
  else entry.element.removeAttribute('data-side');
}

function applyAll(): void {
  for (const entry of entries) apply(entry);
}

export function setLabelContext(next: LabelContext | null): void {
  context = next;
  applyAll();
}

export function setLabelView(next: ViewTransform): void {
  view = next;
  applyAll();
}

export function refreshLabelMetrics(): void {
  for (const entry of entries) entry.size = null;
  applyAll();
}

export function trackLabel(element: HTMLElement, position: NormalizedPoint): () => void {
  const entry: Entry = { element, position, size: null, side: 'right' };
  entries.add(entry);
  apply(entry);
  return () => {
    entries.delete(entry);
  };
}

export function resetLabelFlip(): void {
  entries.clear();
  context = null;
  view = null;
}
