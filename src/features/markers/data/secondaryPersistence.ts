import type { MessageKey } from '@/i18n/messages/fr-FR';
import { text } from '@/i18n/text';
import { onDatabaseDeleted, type UserMarkersDb } from './db';
import {
  clearSecondaryError,
  errorDetail,
  reportSecondaryError,
  TransactionFailure,
  type SecondaryStore,
} from './saveStatus';
import type { TabChannel } from './tabSync';

export type SecondaryTable =
  | 'customFilters'
  | 'customStatuses'
  | 'locationAnnotations'
  | 'players'
  | 'factions'
  | 'backups'
  | 'customRaces'
  | 'diplomacyRelations'
  | 'customCategories';

export type TableWrite = {
  table: SecondaryTable;
  clear?: boolean;
  puts: readonly object[];
  deletes: readonly string[];
};

/** Écritures à faire pour rattraper l'état courant ; `commit` l'adopte comme état enregistré. */
export type WritePlan = { writes: readonly TableWrite[]; commit(): void };

export type SecondarySpec = {
  store: SecondaryStore;
  tables: readonly SecondaryTable[];
  /** Lit la base, hydrate le store et retient l'état enregistré. */
  load(): Promise<void>;
  /** Relit la base après la modification d'un autre onglet et fusionne. */
  reload(): Promise<void>;
  plan(): WritePlan | null;
  /** Oublie l'état enregistré : tout sera réécrit (base recréée). */
  invalidate(): void;
  subscribe(onChange: () => void): () => void;
};

export type SecondaryHandle = {
  flush(): Promise<void>;
  stop(): void;
};

const STORE_LABELS: Readonly<Record<SecondaryStore, MessageKey>> = {
  annotations: 'status.secondary.annotations',
  multiplayer: 'status.secondary.multiplayer',
  customFilters: 'status.secondary.customFilters',
  customCategories: 'status.secondary.customCategories',
};

const writeMessage = (store: SecondaryStore, error: unknown) =>
  text('status.secondaryWriteFailed', {
    label: text(STORE_LABELS[store]),
    detail: errorDetail(error),
  });

const loadMessage = (store: SecondaryStore, error: unknown) =>
  text('status.secondaryLoadFailed', {
    label: text(STORE_LABELS[store]),
    detail: errorDetail(error),
  });

export function startSecondaryPersistence(
  db: UserMarkersDb,
  spec: SecondarySpec,
  opts: { channel?: TabChannel | null } = {},
): SecondaryHandle {
  const channel = opts.channel ?? null;
  let stopped = false;
  let ready = false;
  let writeQueued = false;
  let reloadQueued = false;
  let queue: Promise<void> = Promise.resolve();

  const reportWriteFailure = (error: unknown) => {
    reportSecondaryError(spec.store, writeMessage(spec.store, error));
  };

  async function ensureReady(): Promise<boolean> {
    if (ready) return true;
    try {
      await spec.load();
    } catch (error) {
      reportSecondaryError(spec.store, loadMessage(spec.store, error));
      // Dexie rejette toutes les opérations après un échec d'ouverture : refermer permet un nouvel essai.
      if (db.hasFailed()) db.close({ disableAutoOpen: false });
      return false;
    }
    ready = true;
    clearSecondaryError(spec.store);
    return true;
  }

  async function write(): Promise<void> {
    if (stopped || !(await ensureReady())) return;
    const plan = spec.plan();
    if (!plan) {
      clearSecondaryError(spec.store);
      return;
    }
    await db.transaction(
      'rw',
      spec.tables.map((name) => db.table(name)),
      async () => {
        for (const entry of plan.writes) {
          const table = db.table(entry.table);
          if (entry.clear) await table.clear();
          if (entry.deletes.length > 0) await table.bulkDelete([...entry.deletes]);
          if (entry.puts.length > 0) await table.bulkPut([...entry.puts]);
        }
      },
    );
    plan.commit();
    clearSecondaryError(spec.store);
    channel?.notify(spec.store);
  }

  function schedule(): void {
    if (stopped || writeQueued) return;
    writeQueued = true;
    queue = queue
      .then(() => {
        writeQueued = false;
        return write();
      })
      .catch(reportWriteFailure);
  }

  function requestReload(): void {
    if (stopped || reloadQueued) return;
    reloadQueued = true;
    queue = queue
      .then(async () => {
        reloadQueued = false;
        if (stopped) return;
        if (!ready) {
          await ensureReady();
          return;
        }
        try {
          await spec.reload();
        } catch (error) {
          reportSecondaryError(spec.store, loadMessage(spec.store, error));
        }
      })
      .catch(reportWriteFailure);
  }

  /** Transaction validée (commit()) de façon synchrone pour survivre à la fermeture de la page. */
  function flushSync(): void {
    if (stopped || !ready) return;
    const plan = spec.plan();
    if (!plan) return;
    const idb = db.backendDB();
    if (!idb) return;
    let tx: IDBTransaction;
    try {
      tx = idb.transaction([...spec.tables], 'readwrite');
      for (const entry of plan.writes) {
        const store = tx.objectStore(entry.table);
        if (entry.clear) store.clear();
        for (const id of entry.deletes) store.delete(id);
        for (const value of entry.puts) store.put(value);
      }
      tx.commit();
    } catch (error) {
      reportWriteFailure(error);
      return;
    }
    tx.oncomplete = () => {
      plan.commit();
      clearSecondaryError(spec.store);
      channel?.notify(spec.store);
    };
    tx.onabort = () => reportWriteFailure(tx.error ?? new TransactionFailure('aborted'));
  }

  const offReset = onDatabaseDeleted(db, () => {
    spec.invalidate();
    schedule();
  });

  const unsubscribe = spec.subscribe(schedule);
  const offChannel = channel?.subscribe(requestReload, spec.store);

  const onPageHide = () => flushSync();
  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') flushSync();
  };
  const onBeforeUnload = (event: BeforeUnloadEvent) => {
    if (!ready || spec.plan() === null || db.backendDB() !== null) return;
    event.preventDefault();
    event.returnValue = '';
  };
  const hasWindow = typeof window !== 'undefined';
  const hasDocument = typeof document !== 'undefined';
  if (hasWindow) {
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onBeforeUnload);
  }
  if (hasDocument) document.addEventListener('visibilitychange', onVisibilityChange);

  schedule();

  return {
    async flush() {
      let current: Promise<void>;
      do {
        current = queue;
        await current;
      } while (current !== queue);
    },
    stop() {
      stopped = true;
      unsubscribe();
      offChannel?.();
      offReset();
      if (hasWindow) {
        window.removeEventListener('pagehide', onPageHide);
        window.removeEventListener('beforeunload', onBeforeUnload);
      }
      if (hasDocument) document.removeEventListener('visibilitychange', onVisibilityChange);
    },
  };
}
