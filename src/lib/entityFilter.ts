import { normalizeText } from './normalizeText';

export type EntityOption = {
  id: string;
  label: string;
  color?: string;
};

export function filterEntityOptions<T extends EntityOption>(
  options: readonly T[],
  selectedIds: ReadonlySet<string> | readonly string[],
  query: string,
  locale: string = 'fr-FR',
): T[] {
  const selected = 'has' in selectedIds ? selectedIds : new Set(selectedIds);
  const normalizedQuery = normalizeText(query);
  const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });
  const matches: { option: T; priority: number }[] = [];

  for (const option of options) {
    if (selected.has(option.id)) continue;

    const label = normalizedQuery === '' ? '' : normalizeText(option.label);
    if (!label.includes(normalizedQuery)) continue;

    matches.push({ option, priority: label.startsWith(normalizedQuery) ? 0 : 1 });
  }

  matches.sort((a, b) => {
    const order = a.priority - b.priority || collator.compare(a.option.label, b.option.label);
    if (order !== 0) return order;
    if (a.option.id === b.option.id) return 0;
    return a.option.id < b.option.id ? -1 : 1;
  });

  return matches.map(({ option }) => option);
}
