import { RotateCcw, ShieldCheck, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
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
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/i18n';
import { showNotice } from '@/lib/transientNotice';
import {
  createLocalBackup,
  deleteLocalBackup,
  evictionNotice,
  restoreLocalBackup,
} from '../data/multiplayerPersistence';
import { MAX_BACKUP_NAME_LENGTH, MAX_BACKUPS, type LocalBackup } from '../model/multiplayer';
import { useMultiplayerStore } from '../state/multiplayerStore';

export function LocalBackupsDialog() {
  const open = useMultiplayerStore((s) => s.backupsOpen);
  const setOpen = useMultiplayerStore((s) => s.setBackupsOpen);
  const backups = useMultiplayerStore((s) => s.backups);
  const { t, formatDateTime } = useI18n();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState<LocalBackup | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LocalBackup | null>(null);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const label = name.trim() === '' ? formatDateTime(new Date().toISOString()) : name.trim();
      const created = await createLocalBackup(label);
      if (created) {
        setName('');
        showNotice(evictionNotice(created.evicted) ?? t('backups.createdNotice'));
      } else {
        showNotice(t('status.saveError'));
      }
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    const target = restoreTarget;
    if (!target) return;
    setRestoreTarget(null);
    setBusy(true);
    try {
      if (await restoreLocalBackup(target.id)) {
        showNotice(t('backups.restoredNotice', { name: target.name }));
        setOpen(false);
      } else {
        showNotice(t('status.saveError'));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[88vh] w-[min(95vw,40rem)] max-w-none flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="shrink-0 border-b border-rule px-5 py-4">
            <DialogTitle>{t('backups.title')}</DialogTitle>
            <DialogDescription>{t('backups.desc')}</DialogDescription>
          </DialogHeader>

          <div className="scrollbar-themed grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-5 py-4">
            <p className="flex items-start gap-2 rounded-md border border-rule bg-ink px-3 py-2 text-xs text-ochre">
              <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-rust" />
              <span>{t('backups.securityNote')}</span>
            </p>

            <form className="flex flex-wrap items-center gap-2" onSubmit={create}>
              <Input
                value={name}
                maxLength={MAX_BACKUP_NAME_LENGTH}
                placeholder={t('backups.namePlaceholder')}
                aria-label={t('backups.namePlaceholder')}
                autoComplete="off"
                className="min-w-48 flex-1"
                onChange={(event) => setName(event.target.value)}
              />
              <Button type="submit" disabled={busy || backups.length >= MAX_BACKUPS}>
                {t('backups.createBtn')}
              </Button>
            </form>

            {backups.length === 0 ? (
              <p className="text-sm text-ochre">{t('backups.empty')}</p>
            ) : (
              <ul className="m-0 grid list-none gap-2 p-0">
                {backups.map((backup) => (
                  <li
                    key={backup.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-rule bg-ink-surface px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium break-words text-sand">{backup.name}</div>
                      <div className="text-xs text-ochre tabular-nums">
                        {formatDateTime(backup.createdAt)}
                      </div>
                      <div className="text-xs text-ochre">
                        {[
                          t('markers.countUnit', { count: backup.summary.markers }),
                          t('players.countUnit', { count: backup.summary.players }),
                          t('factions.countUnit', { count: backup.summary.factions }),
                        ].join(' · ')}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() => setRestoreTarget(backup)}
                      >
                        <RotateCcw />
                        {t('backups.restoreBtn')}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={busy}
                        aria-label={`${t('app.delete')} - ${backup.name}`}
                        onClick={() => setDeleteTarget(backup)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={restoreTarget !== null}
        onOpenChange={(next) => !next && setRestoreTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('backups.restoreConfirmTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('backups.restoreConfirmBody', { name: restoreTarget?.name ?? '' })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('app.cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={() => void restore()}>
              {t('backups.restoreBtn')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(next) => !next && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('backups.deleteConfirmTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('backups.deleteConfirmBody', { name: deleteTarget?.name ?? '' })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('app.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteTarget) deleteLocalBackup(deleteTarget.id);
                setDeleteTarget(null);
              }}
            >
              {t('app.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
