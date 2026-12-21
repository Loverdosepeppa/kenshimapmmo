/**
 * Fusion à trois voies d'un onglet avec la base relue : `base` est ce que l'onglet avait enregistré,
 * `local` son état courant, `remote` la base relue. Une entrée non modifiée localement prend la valeur
 * relue (ajout, modification ou suppression par un autre onglet) ; une entrée modifiée localement est
 * conservée et sera réécrite.
 */
export function mergeMaps<T>(
  base: ReadonlyMap<string, T>,
  local: ReadonlyMap<string, T>,
  remote: ReadonlyMap<string, T>,
  same: (a: T | undefined, b: T | undefined) => boolean,
): Map<string, T> {
  const result = new Map<string, T>();
  const ids = new Set([...local.keys(), ...base.keys(), ...remote.keys()]);
  for (const id of ids) {
    const value = same(local.get(id), base.get(id)) ? remote.get(id) : local.get(id);
    if (value !== undefined) result.set(id, value);
  }
  return result;
}

export function mergeLists(
  base: readonly string[],
  local: readonly string[],
  remote: readonly string[],
): string[] {
  const baseSet = new Set(base);
  const localSet = new Set(local);
  const removedHere = new Set(base.filter((item) => !localSet.has(item)));
  const result = remote.filter((item) => !removedHere.has(item));
  const kept = new Set(result);
  for (const item of local) {
    if (!baseSet.has(item) && !kept.has(item)) {
      result.push(item);
      kept.add(item);
    }
  }
  return result;
}
