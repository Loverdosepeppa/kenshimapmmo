import { sameMarker, type UserMarker } from '../model/marker';

export type MarkerRecord = Readonly<Record<string, UserMarker>>;

export type SyncConflict = { id: string; local: UserMarker | null; remote: UserMarker | null };

export type ConflictKind = 'modified' | 'deleted-elsewhere' | 'deleted-here';
export type ConflictChoice = 'keep-mine' | 'take-theirs';
export type DraftConflictKind = 'modified' | 'deleted';

export function toRecord(list: readonly UserMarker[]): Record<string, UserMarker> {
  const record: Record<string, UserMarker> = {};
  for (const marker of list) record[marker.id] = marker;
  return record;
}

export type RebaseResult = {
  markers: MarkerRecord;
  persisted: MarkerRecord;
  conflicts: SyncConflict[];
  changed: boolean;
};

export function rebaseOnRemote(input: {
  local: MarkerRecord;
  base: MarkerRecord;
  remote: MarkerRecord;
}): RebaseResult {
  const { local, base, remote } = input;
  let markers: Record<string, UserMarker> | null = null;
  let persisted: Record<string, UserMarker> | null = null;
  const conflicts: SyncConflict[] = [];

  const assign = (
    target: Record<string, UserMarker>,
    id: string,
    value: UserMarker | undefined,
  ) => {
    if (value) target[id] = value;
    else delete target[id];
  };

  const ids = new Set([...Object.keys(local), ...Object.keys(base), ...Object.keys(remote)]);
  for (const id of ids) {
    const l = local[id];
    const b = base[id];
    const r = remote[id];
    if (sameMarker(b, r)) continue;
    if (sameMarker(l, b)) {
      markers ??= { ...local };
      persisted ??= { ...base };
      assign(markers, id, r);
      assign(persisted, id, r);
    } else if (sameMarker(l, r)) {
      persisted ??= { ...base };
      assign(persisted, id, r);
    } else {
      conflicts.push({ id, local: l ?? null, remote: r ?? null });
    }
  }

  return {
    markers: markers ?? local,
    persisted: persisted ?? base,
    conflicts,
    changed: markers !== null || persisted !== null,
  };
}

export function conflictKind(conflict: SyncConflict): ConflictKind {
  if (conflict.remote === null) return 'deleted-elsewhere';
  if (conflict.local === null) return 'deleted-here';
  return 'modified';
}
