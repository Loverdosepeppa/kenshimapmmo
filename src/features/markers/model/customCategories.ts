import { isForbiddenKey } from '@/lib/forbiddenKeys';
import { normalizeText } from '@/lib/normalizeText';

export const MARKER_CATEGORY_IDS = [
  'base',
  'allied_base',
  'resource',
  'trade',
  'danger',
  'recruit',
  'loot',
  'poi',
  'other',
] as const;
export type BuiltinMarkerCategory = (typeof MARKER_CATEGORY_IDS)[number];

export const MAX_CUSTOM_CATEGORIES = 50;
export const MAX_CATEGORY_NAME_LENGTH = 40;

const collator = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });

export function isBuiltinMarkerCategory(id: string): id is BuiltinMarkerCategory {
  return (MARKER_CATEGORY_IDS as readonly string[]).includes(id);
}

/** Nom de catégorie personnalisée nettoyé, ou `null` s'il est vide, trop long, réservé ou intégré. */
export function cleanCategoryName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.trim();
  if (name === '' || name.length > MAX_CATEGORY_NAME_LENGTH) return null;
  if (isForbiddenKey(name) || isBuiltinMarkerCategory(normalizeText(name))) return null;
  return name;
}

export function hasCategoryName(names: readonly string[], name: string): boolean {
  const key = normalizeText(name);
  return names.some((known) => normalizeText(known) === key);
}

export function mergeCategoryNames(...lists: readonly (readonly unknown[])[]): string[] {
  const merged: string[] = [];
  const seen = new Set<string>();
  for (const list of lists) {
    for (const raw of list) {
      const name = cleanCategoryName(raw);
      if (name === null) continue;
      const key = normalizeText(name);
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(name);
    }
  }
  return merged.sort((a, b) => collator.compare(a, b)).slice(0, MAX_CUSTOM_CATEGORIES);
}
