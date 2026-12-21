import { pinHitFactor, pinVisualFactor, quantizePinFactor } from '@/map/viewport/viewMath';

const HIT_BASE = 'translate(-50%, -50%)';

type Target = { hit: HTMLElement; visual: HTMLElement | null };

const targets = new Set<Target>();
let factor = 1;
let hitTransform = '';
let visualTransform = '';

function write(target: Target): void {
  target.hit.style.transform = hitTransform;
  if (target.visual) target.visual.style.transform = visualTransform;
}

export function setPinFactor(value: number): void {
  const next = quantizePinFactor(value);
  if (next === factor) return;
  factor = next;
  const hit = next === 1 ? '' : `${HIT_BASE} scale(${pinHitFactor(next)})`;
  const visualScale = pinVisualFactor(next);
  const visual = next === 1 || visualScale === 1 ? '' : `scale(${visualScale})`;
  const hitChanged = hit !== hitTransform;
  const visualChanged = visual !== visualTransform;
  hitTransform = hit;
  visualTransform = visual;
  for (const target of targets) {
    if (hitChanged) target.hit.style.transform = hitTransform;
    if (visualChanged && target.visual) target.visual.style.transform = visualTransform;
  }
}

export function trackPin(hit: HTMLElement): () => void {
  const target: Target = { hit, visual: hit.querySelector<HTMLElement>('[data-pin-visual]') };
  if (factor !== 1) write(target);
  targets.add(target);
  return () => {
    targets.delete(target);
  };
}
