import { isSheetDirty, useMarkersStore } from '../state/markersStore';

type UnloadEventLike = { preventDefault(): void; returnValue: unknown };

export type UnloadTarget = {
  addEventListener(type: 'beforeunload', listener: (event: BeforeUnloadEvent) => void): void;
  removeEventListener(type: 'beforeunload', listener: (event: BeforeUnloadEvent) => void): void;
};

export function warnIfDraftDirty(event: UnloadEventLike): boolean {
  if (!isSheetDirty(useMarkersStore.getState().sheet)) return false;
  event.preventDefault();
  event.returnValue = '';
  return true;
}

export function startDraftUnloadGuard(target: UnloadTarget = window): () => void {
  const onBeforeUnload = (event: BeforeUnloadEvent) => {
    warnIfDraftDirty(event);
  };
  target.addEventListener('beforeunload', onBeforeUnload);
  return () => target.removeEventListener('beforeunload', onBeforeUnload);
}
