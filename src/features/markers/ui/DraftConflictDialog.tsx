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
import { useI18n } from '@/i18n';
import { useMarkersStore } from '../state/markersStore';

export function DraftConflictDialog({ name }: { name: string }) {
  const conflict = useMarkersStore((s) => s.draftConflict);
  const resolve = useMarkersStore((s) => s.resolveDraftConflict);
  const { t } = useI18n();
  if (!conflict) return null;

  return (
    <AlertDialog open onOpenChange={(open) => !open && resolve('back')}>
      <AlertDialogContent className="sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>{t('dialog.draftConflict.title')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('dialog.draftConflict.body', { name })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-wrap">
          <AlertDialogCancel>{t('dialog.draftConflict.back')}</AlertDialogCancel>
          <Button variant="outline" onClick={() => resolve('abandon')}>
            {t('dialog.draftConflict.abandon')}
          </Button>
          <Button onClick={() => resolve('overwrite')}>
            {t('dialog.draftConflict.overwrite')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
