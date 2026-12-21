import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useI18n } from '@/i18n';
import { useMarkersStore } from '../state/markersStore';
import { discardDraft } from './cancelDraft';
import { focusForm } from './formFocus';

export function DiscardDraftDialog() {
  const confirming = useMarkersStore(
    (s) => s.sheet.kind !== 'closed' && s.sheet.kind !== 'view' && !!s.sheet.confirmingDiscard,
  );
  const dismiss = useMarkersStore((s) => s.dismissDiscard);
  const { t } = useI18n();

  return (
    <AlertDialog open={confirming} onOpenChange={(open) => !open && dismiss()}>
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          focusForm();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{t('dialog.discard.title')}</AlertDialogTitle>
          <AlertDialogDescription>{t('dialog.discard.body')}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('dialog.discard.keep')}</AlertDialogCancel>
          <AlertDialogAction onClick={discardDraft}>{t('dialog.discard.leave')}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
