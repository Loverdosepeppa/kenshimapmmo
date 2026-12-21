import { useMemo } from 'react';
import { create } from 'zustand';

export type SecondaryStore = 'annotations' | 'multiplayer' | 'customFilters';

export type SaveStatus = {
  state: 'idle' | 'saving' | 'saved' | 'error' | 'conflict';
  message?: string;
  summary?: string;
  notice?: string;
  rejectedCount: number;
  rejectedReasons?: string[];
  secondaryErrors?: Partial<Record<SecondaryStore, string>>;
};

const SECONDARY_SUMMARY = 'données de suivi non enregistrées';

export function errorDetail(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'erreur inconnue';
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

export function reportSecondaryError(store: SecondaryStore, message: string): void {
  useSaveStatusStore.setState((s) => {
    if (s.status.secondaryErrors?.[store] === message) return s;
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
export function effectiveSaveStatus(status: SaveStatus): SaveStatus {
  const errors = Object.values(status.secondaryErrors ?? {});
  if (errors.length === 0) return status;
  const message = [status.message, ...errors].filter(Boolean).join(' ');
  if (status.state === 'conflict') return { ...status, message };
  return {
    ...status,
    state: 'error',
    message,
    summary: status.state === 'error' && status.summary ? status.summary : SECONDARY_SUMMARY,
  };
}

export const useSaveStatus = (): SaveStatus => {
  const status = useSaveStatusStore((s) => s.status);
  return useMemo(() => effectiveSaveStatus(status), [status]);
};
