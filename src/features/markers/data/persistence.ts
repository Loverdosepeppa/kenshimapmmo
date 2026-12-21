import { create } from 'zustand';
import { markerById, type UserMarker } from '../model/marker';
import { useMarkersStore } from '../state/markersStore';
import { useConflictStore } from './conflictStore';
import { startCustomFiltersSync, type CustomFiltersRepository } from './customFiltersRepository';
import type { UserMarkersDb } from './db';
import type { ExpectedRows, LoadResult, MarkersRepository, WriteResult } from './markersRepository';
import { rebaseOnRemote, toRecord, type ConflictChoice, type SyncConflict } from './syncMarkers';
import type { TabChannel } from './tabSync';

export type SaveStatus = {
  state: 'idle' | 'saving' | 'saved' | 'error' | 'conflict';
  message?: string;
  summary?: string;
  notice?: string;
  rejectedCount: number;
  rejectedReasons?: string[];
};

const DEFAULT_DEBOUNCE_MS = 400;
const UNAVAILABLE_MESSAGE = 'Sauvegarde locale indisponible';
const UNAVAILABLE_SUMMARY = 'base locale indisponible';
const UNSAVED_SUMMARY = 'modifications non enregistrées';

type StatusStore = { status: SaveStatus };

export const useSaveStatusStore = create<StatusStore>()(() => ({
  status: { state: 'idle', rejectedCount: 0 },
}));

export const useSaveStatus = (): SaveStatus => useSaveStatusStore((s) => s.status);

function patchStatus(patch: Partial<SaveStatus>): void {
  useSaveStatusStore.setState((s) => {
    const next: SaveStatus = { ...s.status, ...patch };
    if (patch.state !== undefined && !('message' in patch)) delete next.message;
    if (patch.state !== undefined && !('summary' in patch)) delete next.summary;
    return { status: next };
  });
}

function errorDetail(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'erreur inconnue';
}

function writeErrorMessage(error: unknown): string {
  return `Écriture locale impossible (${errorDetail(error)}). Vos marqueurs restent en mémoire ; nouvel essai à la prochaine modification.`;
}

function internalErrorMessage(error: unknown): string {
  return `Traitement interne impossible (${errorDetail(error)}). Vos marqueurs restent en mémoire ; nouvel essai à la prochaine modification.`;
}

function conflictMessage(count: number): string {
  return `${count} ${count > 1 ? 'marqueurs en conflit' : 'marqueur en conflit'} avec un autre onglet : à résoudre.`;
}

function rewriteNotice(count: number): string {
  return `Base locale recréée : ${count} ${count > 1 ? 'marqueurs réécrits' : 'marqueur réécrit'}.`;
}

export function reportPersistenceUnavailable(): void {
  patchStatus({ state: 'error', message: UNAVAILABLE_MESSAGE, summary: UNAVAILABLE_SUMMARY });
}

function reportRejected(rejected: LoadResult['rejected']): void {
  if (rejected.length === 0) {
    patchStatus({ rejectedCount: 0, rejectedReasons: undefined });
    return;
  }
  patchStatus({
    rejectedCount: rejected.length,
    rejectedReasons: rejected.map((r) => `${String(r.id ?? '(sans id)')} : ${r.reason}`),
  });
}

export type SyncBatch = {
  replace: boolean;
  all: UserMarker[];
  puts: UserMarker[];
  deletes: string[];
};

/**
 * Transaction IndexedDB créée et validée (commit()) de façon synchrone pour survivre à la fermeture de
 * la page ; sans contrôle optimiste. Retourne `null` si elle n'a pas pu démarrer.
 */
export type SyncWriter = (batch: SyncBatch) => Promise<void> | null;

export function createIdbSyncWriter(db: UserMarkersDb): SyncWriter {
  return (batch) => {
    const idb = db.backendDB();
    if (!idb) return null;
    let tx: IDBTransaction;
    try {
      tx = idb.transaction('markers', 'readwrite');
      const store = tx.objectStore('markers');
      if (batch.replace) {
        store.clear();
        for (const marker of batch.all) store.put(marker);
      } else {
        for (const marker of batch.puts) store.put(marker);
        for (const id of batch.deletes) store.delete(id);
      }
      tx.commit();
    } catch {
      return null;
    }
    return new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error('Transaction annulée'));
      tx.onerror = () => reject(tx.error ?? new Error('Transaction en erreur'));
    });
  };
}

type Controller = {
  flush(): Promise<void>;
  resolveConflict(id: string, choice: ConflictChoice): void;
  stop(): void;
};
let active: Controller | null = null;

export function flushPending(): Promise<void> {
  return active ? active.flush() : Promise.resolve();
}

export function resolveConflict(id: string, choice: ConflictChoice): void {
  active?.resolveConflict(id, choice);
}

export type PersistenceOptions = {
  debounceMs?: number;
  syncWriter?: SyncWriter;
  channel?: TabChannel | null;
  customFilters?: CustomFiltersRepository;
};

export async function startPersistence(
  repo: MarkersRepository,
  opts: PersistenceOptions = {},
): Promise<() => void> {
  const debounceMs = opts.debounceMs ?? DEFAULT_DEBOUNCE_MS;
  const channel = opts.channel ?? null;
  active?.stop();
  useSaveStatusStore.setState({ status: { state: 'idle', rejectedCount: 0 } });
  useConflictStore.getState().clear();

  const tokenAtStart = useMarkersStore.getState().replaceToken;
  let loaded: LoadResult | null = null;
  try {
    loaded = await repo.loadAll();
  } catch {
    reportPersistenceUnavailable();
  }

  let isLoaded = loaded !== null;
  let persisted: Record<string, UserMarker> = {};
  let replaceGeneration = useMarkersStore.getState().replaceToken !== tokenAtStart ? 1 : 0;
  let replacedGeneration = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  let queue: Promise<void> = Promise.resolve();
  let syncGeneration = 0;
  let resetGeneration = 0;
  let inFlightIds = new Set<string>();
  let syncedSnapshot: Record<string, UserMarker> | null = null;
  let syncedReplaceGeneration = -1;
  let applyingRemote = false;
  let rewriting = false;
  let noticeShown = false;
  const blocked = new Map<string, SyncConflict>();

  function adopt(result: LoadResult): void {
    persisted = {};
    for (const marker of result.markers) persisted[marker.id] = marker;
    reportRejected(result.rejected);
  }

  function applyToStore(markers: Readonly<Record<string, UserMarker>>): void {
    applyingRemote = true;
    try {
      useMarkersStore.getState().applySync(markers);
    } finally {
      applyingRemote = false;
    }
  }

  if (loaded) {
    adopt(loaded);
    useMarkersStore.getState().hydrate(loaded.markers);
  }

  function publishConflicts(): void {
    useConflictStore.getState().setConflicts([...blocked.values()]);
  }

  function schedule(): void {
    if (noticeShown) {
      noticeShown = false;
      patchStatus({ notice: undefined });
    }
    patchStatus({ state: 'saving' });
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), debounceMs);
  }

  function pendingChanges() {
    const snapshot = useMarkersStore.getState().markers;
    const generation = replaceGeneration;
    const replace = generation !== replacedGeneration;
    const puts = Object.values(snapshot).filter(
      (m) => !blocked.has(m.id) && markerById(persisted, m.id) !== m,
    );
    const deletes = [...new Set([...Object.keys(persisted), ...inFlightIds])].filter(
      (id) => !Object.hasOwn(snapshot, id) && !blocked.has(id),
    );
    return { snapshot, generation, replace, puts, deletes };
  }

  function hasPendingChanges(): boolean {
    const { replace, puts, deletes } = pendingChanges();
    return replace || puts.length > 0 || deletes.length > 0;
  }

  function applyIdleStatus(extra: Partial<SaveStatus> = {}): void {
    if (blocked.size > 0) {
      patchStatus({ state: 'conflict', message: conflictMessage(blocked.size), ...extra });
    } else {
      patchStatus({ state: 'saved', ...extra });
    }
  }

  function settle(extra: Partial<SaveStatus> = {}): void {
    if (hasPendingChanges()) schedule();
    else applyIdleStatus(extra);
  }

  function expectedFor(ids: string[]): ExpectedRows {
    const expected: Record<string, UserMarker | null> = {};
    for (const id of ids) expected[id] = markerById(persisted, id) ?? null;
    return expected;
  }

  function takeConflicts(
    result: WriteResult | undefined,
    localOf: (id: string) => UserMarker | null,
  ): Set<string> {
    const rejectedIds = new Set<string>();
    for (const conflict of result?.conflicts ?? []) {
      rejectedIds.add(conflict.id);
      blocked.set(conflict.id, {
        id: conflict.id,
        local: localOf(conflict.id),
        remote: conflict.remote,
      });
    }
    return rejectedIds;
  }

  async function ensureLoaded(): Promise<boolean> {
    if (isLoaded) return true;
    let result: LoadResult;
    try {
      await repo.reconnect();
      result = await repo.loadAll();
    } catch {
      reportPersistenceUnavailable();
      return false;
    }
    isLoaded = true;
    adopt(result);
    applyingRemote = true;
    try {
      useMarkersStore.getState().hydrate(result.markers);
    } finally {
      applyingRemote = false;
    }
    return true;
  }

  async function write(): Promise<void> {
    if (stopped) return;
    if (!(await ensureLoaded())) return;
    const { snapshot, generation, replace, puts, deletes } = pendingChanges();

    if (!replace && puts.length === 0 && deletes.length === 0) {
      if (useSaveStatusStore.getState().status.state === 'saving') applyIdleStatus();
      return;
    }

    patchStatus({ state: 'saving' });
    const syncAtStart = syncGeneration;
    const resetAtStart = resetGeneration;
    const wasReset = () => resetGeneration !== resetAtStart;
    let wrote = false;
    let writtenCount = 0;
    try {
      if (replace) {
        inFlightIds = new Set(Object.keys(snapshot));
        await repo.replaceAll(Object.values(snapshot));
        replacedGeneration = Math.max(replacedGeneration, generation);
        if (!wasReset()) {
          persisted = snapshot;
          blocked.clear();
        }
        reportRejected([]);
        wrote = true;
        writtenCount = Object.keys(snapshot).length;
      } else {
        if (puts.length > 0) {
          inFlightIds = new Set(puts.map((m) => m.id));
          const result = await repo.putMany(puts, expectedFor(puts.map((m) => m.id)));
          const refused = wasReset()
            ? new Set<string>()
            : takeConflicts(result, (id) => markerById(snapshot, id) ?? null);
          // Un vidage synchrone plus récent tient persisted à jour : l'écraser ferait réécrire la base.
          if (syncGeneration === syncAtStart && !wasReset()) {
            persisted = { ...persisted };
            for (const marker of puts) if (!refused.has(marker.id)) persisted[marker.id] = marker;
          }
          writtenCount += puts.length - refused.size;
          wrote = wrote || puts.length > refused.size;
        }
        if (deletes.length > 0) {
          if (syncGeneration !== syncAtStart || wasReset()) {
            publishConflicts();
            if (!hasPendingChanges()) applyIdleStatus();
            return;
          }
          const result = await repo.deleteMany(deletes, expectedFor(deletes));
          const refused = takeConflicts(result, () => null);
          persisted = { ...persisted };
          for (const id of deletes) if (!refused.has(id)) delete persisted[id];
          wrote = wrote || deletes.length > refused.size;
        }
      }
      publishConflicts();
      if (wrote) channel?.notify();
      if (rewriting && wrote && !wasReset()) {
        rewriting = false;
        noticeShown = true;
        settle({ notice: rewriteNotice(writtenCount) });
      } else {
        settle();
      }
    } catch (error) {
      patchStatus({
        state: 'error',
        message: writeErrorMessage(error),
        summary: UNSAVED_SUMMARY,
      });
    } finally {
      inFlightIds = new Set();
    }
  }

  function reportInternalFailure(error: unknown): void {
    patchStatus({
      state: 'error',
      message: internalErrorMessage(error),
      summary: UNSAVED_SUMMARY,
    });
  }

  function flush(): Promise<void> {
    clearTimeout(timer);
    timer = undefined;
    queue = queue.then(write).catch(reportInternalFailure);
    return queue;
  }

  async function resync(): Promise<void> {
    if (stopped || !isLoaded) return;
    const resetAtStart = resetGeneration;
    let result: LoadResult;
    try {
      result = await repo.loadAll();
    } catch {
      return;
    }
    if (stopped || resetGeneration !== resetAtStart) return;
    const current = useMarkersStore.getState().markers;
    const rebased = rebaseOnRemote({
      local: current,
      base: persisted,
      remote: toRecord(result.markers),
    });
    persisted = rebased.persisted;
    reportRejected(result.rejected);
    if (rebased.markers !== current) applyToStore(rebased.markers);

    const before = blocked.size;
    blocked.clear();
    for (const conflict of rebased.conflicts) blocked.set(conflict.id, conflict);
    publishConflicts();
    const { state } = useSaveStatusStore.getState().status;
    if (blocked.size > 0) {
      if (state !== 'error' && !hasPendingChanges()) applyIdleStatus();
    } else if (before > 0 && state === 'conflict') {
      settle();
    }
  }

  let resyncQueued = false;
  function requestResync(): void {
    if (resyncQueued) return;
    resyncQueued = true;
    queue = queue.then(() => {
      resyncQueued = false;
      return resync().catch(reportInternalFailure);
    });
  }

  function resolve(id: string, choice: ConflictChoice): void {
    const conflict = blocked.get(id);
    if (!conflict) return;
    blocked.delete(id);
    persisted = { ...persisted };
    if (conflict.remote) persisted[id] = conflict.remote;
    else delete persisted[id];
    if (choice === 'take-theirs') {
      const next = { ...useMarkersStore.getState().markers };
      if (conflict.remote) next[id] = conflict.remote;
      else delete next[id];
      applyToStore(next);
    }
    publishConflicts();
    if (choice === 'keep-mine') schedule();
    else settle();
  }

  function onReset(): void {
    resetGeneration += 1;
    persisted = {};
    blocked.clear();
    publishConflicts();
    if (Object.keys(useMarkersStore.getState().markers).length === 0) {
      if (useSaveStatusStore.getState().status.state === 'conflict') applyIdleStatus();
      return;
    }
    rewriting = true;
    schedule();
  }

  const unsubscribe = useMarkersStore.subscribe((state, previous) => {
    if (state.markers === previous.markers && state.replaceToken === previous.replaceToken) return;
    if (applyingRemote) return;
    if (state.replaceToken !== previous.replaceToken) replaceGeneration += 1;
    schedule();
  });
  const offReset = repo.onReset(onReset);
  const offChannel = channel?.subscribe(requestResync);

  // Vidage synchrone sans contrôle optimiste (commit() ne peut pas relire) : il n'importe que sans
  // BroadcastChannel, où un onglet obsolète écraserait la ligne qu'un autre vient de changer.
  function flushOnHide(): void {
    const writer = opts.syncWriter;
    if (!writer) {
      void flush();
      return;
    }
    const { snapshot, generation, replace, puts, deletes } = pendingChanges();
    if (!replace && puts.length === 0 && deletes.length === 0) {
      void flush();
      return;
    }
    if (snapshot === syncedSnapshot && generation === syncedReplaceGeneration) return;

    let done: Promise<void> | null;
    try {
      done = writer({ replace, all: Object.values(snapshot), puts, deletes });
    } catch {
      done = null;
    }
    if (!done) {
      void flush();
      return;
    }

    clearTimeout(timer);
    timer = undefined;
    syncGeneration += 1;
    syncedSnapshot = snapshot;
    syncedReplaceGeneration = generation;
    patchStatus({ state: 'saving' });
    done.then(
      () => {
        if (replace) {
          persisted = snapshot;
          replacedGeneration = Math.max(replacedGeneration, generation);
          blocked.clear();
          publishConflicts();
          reportRejected([]);
        } else {
          persisted = { ...persisted };
          for (const marker of puts) persisted[marker.id] = marker;
          for (const id of deletes) delete persisted[id];
        }
        channel?.notify();
        const upToDate =
          useMarkersStore.getState().markers === snapshot && replaceGeneration === generation;
        if (upToDate) applyIdleStatus();
        else patchStatus({ state: 'saving' });
      },
      (error: unknown) => {
        syncedSnapshot = null;
        patchStatus({
          state: 'error',
          message: writeErrorMessage(error),
          summary: UNSAVED_SUMMARY,
        });
      },
    );
  }

  const onPageHide = () => flushOnHide();
  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') flushOnHide();
  };
  const onBeforeUnload = (event: BeforeUnloadEvent) => {
    const unresolved = blocked.size > 0;
    const inError = useSaveStatusStore.getState().status.state === 'error';
    if (!unresolved && !hasPendingChanges()) return;
    if (!unresolved) {
      flushOnHide();
      // Même une transaction synchrone peut être annulée plus tard (quota) : l'état d'erreur prévient toujours.
      const coveredBySyncWrite =
        !inError &&
        syncedSnapshot === useMarkersStore.getState().markers &&
        syncedReplaceGeneration === replaceGeneration;
      if (coveredBySyncWrite) return;
    }
    event.preventDefault();
    event.returnValue = '';
  };
  window.addEventListener('pagehide', onPageHide);
  window.addEventListener('beforeunload', onBeforeUnload);
  document.addEventListener('visibilitychange', onVisibilityChange);

  const stopCustomFilters = opts.customFilters ? startCustomFiltersSync(opts.customFilters) : null;

  const controller: Controller = {
    flush,
    resolveConflict: resolve,
    stop() {
      stopped = true;
      clearTimeout(timer);
      unsubscribe();
      offReset();
      offChannel?.();
      stopCustomFilters?.();
      channel?.close();
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      useConflictStore.getState().clear();
      if (active === controller) active = null;
    },
  };
  active = controller;

  const current = useMarkersStore.getState().markers;
  const editedBeforeLoad =
    replaceGeneration > 0 ||
    Object.values(current).some((m) => markerById(persisted, m.id) !== m) ||
    Object.keys(persisted).some((id) => !Object.hasOwn(current, id));
  if (editedBeforeLoad) schedule();

  return controller.stop;
}
