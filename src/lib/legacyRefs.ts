export const MAX_REF_IDS = 30;

export function dedupeIds(ids: readonly string[]): string[] {
  return [...new Set(ids)];
}

export function sameIds(
  a: readonly string[] | undefined,
  b: readonly string[] | undefined,
): boolean {
  const left = a ?? [];
  const right = b ?? [];
  return left.length === right.length && left.every((id, index) => id === right[index]);
}

export function foldLegacyRefs(
  raw: unknown,
  pairs: readonly (readonly [singular: string, plural: string])[],
): unknown {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return raw;
  const source = raw as Record<string, unknown>;
  let result: Record<string, unknown> | null = null;
  for (const [singular, plural] of pairs) {
    if (!Object.hasOwn(source, singular)) continue;
    result ??= { ...source };
    const legacy = result[singular];
    delete result[singular];
    if (legacy === undefined) continue;
    const current = Object.hasOwn(result, plural) ? result[plural] : undefined;
    if (current === undefined) result[plural] = [legacy];
    else if (Array.isArray(current)) result[plural] = [...(current as unknown[]), legacy];
  }
  return result ?? raw;
}
