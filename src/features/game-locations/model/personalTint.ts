import type { LocationPersonalState } from './filterLocations';

export function personalTint(
  annotation: Pick<LocationPersonalState, 'status' | 'tags'> | undefined,
  statusColors: Readonly<Record<string, string>>,
  tagColors: Readonly<Record<string, string>>,
): string | undefined {
  if (!annotation) return undefined;
  if (annotation.status !== 'none' && Object.hasOwn(statusColors, annotation.status)) {
    return statusColors[annotation.status];
  }
  for (const tag of annotation.tags) {
    if (Object.hasOwn(tagColors, tag)) return tagColors[tag];
  }
  return undefined;
}
