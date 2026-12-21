import { isSheetDirty, useMarkersStore } from '../state/markersStore';
import { requestFocusReturn } from './focusReturn';

export function discardDraft(): void {
  const store = useMarkersStore.getState();
  const { sheet } = store;
  if (sheet.kind === 'create') {
    requestFocusReturn({ marker: null });
    store.closeSheet();
    store.setMode('pan');
  } else if (sheet.kind === 'edit') {
    requestFocusReturn({ marker: sheet.id });
    store.cancelEdit();
  }
}

export function cancelDraft(): void {
  const { sheet, askDiscard } = useMarkersStore.getState();
  if (sheet.kind !== 'create' && sheet.kind !== 'edit') return;
  if (isSheetDirty(sheet)) askDiscard();
  else discardDraft();
}
