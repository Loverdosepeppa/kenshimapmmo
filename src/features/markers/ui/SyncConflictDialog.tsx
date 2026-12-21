import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { useI18n, type MessageKey } from '@/i18n';
import { useConflictStore } from '../data/conflictStore';
import { resolveConflict } from '../data/persistence';
import { conflictKind, type ConflictKind, type SyncConflict } from '../data/syncMarkers';
import { useMarkersStore } from '../state/markersStore';

const BODY_KEYS: Record<ConflictKind, MessageKey> = {
  modified: 'dialog.syncConflict.modified',
  'deleted-elsewhere': 'dialog.syncConflict.deletedElsewhere',
  'deleted-here': 'dialog.syncConflict.deletedHere',
};

function conflictName(conflict: SyncConflict): string {
  return (conflictKind(conflict) === 'deleted-here' ? conflict.remote : conflict.local)?.name ?? '';
}

export function SyncConflictDialog() {
  const conflicts = useConflictStore((s) => s.conflicts);
  const promptOpen = useConflictStore((s) => s.promptOpen);
  const closePrompt = useConflictStore((s) => s.closePrompt);
  const conflict = conflicts[0];
  const currentLocal = useMarkersStore((s) => (conflict ? s.markers[conflict.id] : undefined));
  const { t } = useI18n();
  if (!conflict) return null;

  const shown = conflict.local && currentLocal ? { ...conflict, local: currentLocal } : conflict;
  return (
    <AlertDialog open={promptOpen} onOpenChange={(open) => !open && closePrompt()}>
      <AlertDialogContent className="sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>{t('dialog.syncConflict.title')}</AlertDialogTitle>
          <AlertDialogDescription>
            {conflicts.length > 1 && (
              <span className="mb-1 block text-ochre tabular-nums">
                {t('dialog.syncConflict.progress', { current: 1, total: conflicts.length })}
              </span>
            )}
            {t(BODY_KEYS[conflictKind(shown)], { name: conflictName(shown) })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-wrap">
          <AlertDialogCancel>{t('dialog.syncConflict.later')}</AlertDialogCancel>
          <Button variant="outline" onClick={() => resolveConflict(conflict.id, 'take-theirs')}>
            {t('dialog.syncConflict.keepRemote')}
          </Button>
          <Button onClick={() => resolveConflict(conflict.id, 'keep-mine')}>
            {t('dialog.syncConflict.keepLocal')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
