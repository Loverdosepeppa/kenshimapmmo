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
import type { RefObject } from 'react';
import { focusIfPresent, focusMap } from './focusReturn';

export function DeleteMarkerDialog({
  name,
  open,
  returnFocusRef,
  onCancel,
  onConfirm,
}: {
  name: string;
  open: boolean;
  returnFocusRef: RefObject<HTMLElement | null>;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { t } = useI18n();
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          const trigger = returnFocusRef.current;
          if (trigger?.isConnected && focusIfPresent(trigger)) return;
          focusMap();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{t('dialog.delete.title')}</AlertDialogTitle>
          <AlertDialogDescription>{t('dialog.delete.body', { name })}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('app.cancel')}</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>{t('app.delete')}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
