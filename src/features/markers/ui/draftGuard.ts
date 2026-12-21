import { tCurrent } from '@/i18n';
import { showNotice } from '@/lib/transientNotice';
import { useMarkersStore } from '../state/markersStore';
import { focusForm } from './formFocus';

export function draftInProgress(): boolean {
  const { kind } = useMarkersStore.getState().sheet;
  return kind === 'create' || kind === 'edit';
}

export function notifyDraftInProgress(): void {
  showNotice(tCurrent('status.draftBlocked'));
  focusForm();
}

export function refuseWhileDrafting(): boolean {
  if (!draftInProgress()) return false;
  notifyDraftInProgress();
  return true;
}
