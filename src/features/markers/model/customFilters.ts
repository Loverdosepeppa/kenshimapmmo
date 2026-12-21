import { normalizeText } from '@/lib/normalizeText';
import { MAX_TAG_LENGTH } from './marker';

export const MAX_CUSTOM_FILTERS = 50;

const collator = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });

export function cleanFilterName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.trim();
  return name === '' || name.length > MAX_TAG_LENGTH ? null : name;
}

export function hasFilterName(names: readonly string[], name: string): boolean {
  const key = normalizeText(name);
  return names.some((known) => normalizeText(known) === key);
}

export function mergeFilterNames(...lists: readonly (readonly unknown[])[]): string[] {
  const merged: string[] = [];
  const seen = new Set<string>();
  for (const list of lists) {
    for (const raw of list) {
      const name = cleanFilterName(raw);
      if (name === null) continue;
      const key = normalizeText(name);
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(name);
    }
  }
  return merged.sort((a, b) => collator.compare(a, b)).slice(0, MAX_CUSTOM_FILTERS);
}
