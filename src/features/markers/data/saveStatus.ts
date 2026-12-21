import { useMemo } from 'react';
import { create } from 'zustand';
import { text, type LocalizedText, type TextParam } from '@/i18n/text';

export type SecondaryStore = 'annotations' | 'multiplayer' | 'customFilters' | 'customCategories';

/** Les textes restent des clés de traduction : l'interface les rend dans la langue courante. */
export type SaveStatus = {
  state: 'idle' | 'saving' | 'saved' | 'error' | 'conflict';
  message?: LocalizedText;
  summary?: LocalizedText;
  notice?: LocalizedText;
  rejectedCount: number;
  rejectedReasons?: LocalizedText[];
  secondaryErrors?: Partial<Record<SecondaryStore, LocalizedText>>;
};

/** Statut affiché : messages des marqueurs puis des données secondaires, dans cet ordre. */
export type DisplayedSaveStatus = Omit<SaveStatus, 'message'> & {
  messages: readonly LocalizedText[];
};

/** Transaction IndexedDB annulée ou en erreur sans `DOMException` à rapporter. */
export class TransactionFailure extends Error {
  readonly kind: 'aborted' | 'failed';

  constructor(kind: 'aborted' | 'failed') {
    super(kind === 'aborted' ? 'IndexedDB transaction aborted' : 'IndexedDB transaction failed');
    this.name = 'TransactionFailure';
    this.kind = kind;
  }
}

/** Détail technique d'une erreur : message du navigateur tel quel, sinon un texte traduit. */
export function errorDetail(error: unknown): TextParam {
  if (error instanceof TransactionFailure) {
    return text(
      error.kind === 'aborted' ? 'status.transactionAborted' : 'status.transactionFailed',
    );
  }
  if (error instanceof Error && error.message) return error.message;
  return text('status.unknownError');
}

type StatusStore = { status: SaveStatus };

export const useSaveStatusStore = create<StatusStore>()(() => ({
  status: { state: 'idle', rejectedCount: 0 },
}));

export function patchStatus(patch: Partial<SaveStatus>): void {
  useSaveStatusStore.setState((s) => {
    const next: SaveStatus = { ...s.status, ...patch };
    if (patch.state !== undefined && !('message' in patch)) delete next.message;
    if (patch.state !== undefined && !('summary' in patch)) delete next.summary;
    return { status: next };
  });
}

export function resetStatus(): void {
  useSaveStatusStore.setState((s) => ({
    status: {
      state: 'idle',
      rejectedCount: 0,
      ...(s.status.secondaryErrors ? { secondaryErrors: s.status.secondaryErrors } : {}),
    },
  }));
}

function sameText(a: LocalizedText | undefined, b: LocalizedText): boolean {
  return a !== undefined && JSON.stringify(a) === JSON.stringify(b);
}

export function reportSecondaryError(store: SecondaryStore, message: LocalizedText): void {
  useSaveStatusStore.setState((s) => {
    if (sameText(s.status.secondaryErrors?.[store], message)) return s;
    return {
      status: { ...s.status, secondaryErrors: { ...s.status.secondaryErrors, [store]: message } },
    };
  });
}

export function clearSecondaryError(store: SecondaryStore): void {
  useSaveStatusStore.setState((s) => {
    const errors = s.status.secondaryErrors;
    if (!errors || !Object.hasOwn(errors, store)) return s;
    const next = { ...errors };
    delete next[store];
    const status: SaveStatus = { ...s.status, secondaryErrors: next };
    if (Object.keys(next).length === 0) delete status.secondaryErrors;
    return { status };
  });
}

/** Statut affiché : une erreur des données secondaires reste visible même si les marqueurs sont enregistrés. */
export function effectiveSaveStatus(status: SaveStatus): DisplayedSaveStatus {
  const { message, ...rest } = status;
  const errors = Object.values(status.secondaryErrors ?? {}).filter(
    (error): error is LocalizedText => error !== undefined,
  );
  const messages = [...(message ? [message] : []), ...errors];
  if (errors.length === 0 || status.state === 'conflict') return { ...rest, messages };
  return {
    ...rest,
    state: 'error',
    messages,
    summary:
      status.state === 'error' && status.summary ? status.summary : text('status.secondarySummary'),
  };
}

export const useSaveStatus = (): DisplayedSaveStatus => {
  const status = useSaveStatusStore((s) => s.status);
  return useMemo(() => effectiveSaveStatus(status), [status]);
};
