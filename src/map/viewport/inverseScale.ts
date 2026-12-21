// Échelle inverse écrite ancre par ancre : une variable CSS héritée ferait recalculer le style de tout le sous-arbre à chaque cran de molette.
const targets = new Set<HTMLElement>();
let inverse = 1;
let transform = 'scale(1)';

export function setInverseScale(value: number): void {
  if (value === inverse) return;
  inverse = value;
  transform = `scale(${value})`;
  for (const element of targets) element.style.transform = transform;
}

export function trackInverseScale(element: HTMLElement): () => void {
  element.style.transform = transform;
  targets.add(element);
  return () => {
    targets.delete(element);
  };
}
