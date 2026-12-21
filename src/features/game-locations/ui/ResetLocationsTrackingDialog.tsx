import { useMemo, useState } from 'react';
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
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import { useAnnotationsStore } from '@/features/user-annotations/state/annotationsStore';
import { useI18n } from '@/i18n';
import { statusLabel } from './statusLabel';

const STATUS_ORDER = ['visited', 'in_progress', 'to_explore', 'abandoned'];

type Pending = { target: string; count: number; run(): void };

function Swatch({ color }: { color: string | undefined }) {
  if (!color) return null;
  return (
    <span
      aria-hidden="true"
      className="size-2.5 shrink-0 rounded-full border border-rule-strong"
      style={{ backgroundColor: color }}
    />
  );
}

function ResetButton({
  label,
  color,
  onClick,
}: {
  label: string;
  color?: string | undefined;
  onClick(): void;
}) {
  return (
    <Button
      variant="outline"
      size="sm"
      className="h-auto min-h-7 max-w-full justify-start gap-2 py-1 text-left break-words whitespace-normal"
      onClick={onClick}
    >
      <Swatch color={color} />
      <span className="min-w-0">{label}</span>
    </Button>
  );
}

export function ResetLocationsTrackingDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange(open: boolean): void;
}) {
  const { t } = useI18n();
  const annotations = useAnnotationsStore((s) => s.annotations);
  const customStatuses = useAnnotationsStore((s) => s.customStatuses);
  const clearLocationsByStatus = useAnnotationsStore((s) => s.clearLocationsByStatus);
  const clearAllDimmedLocations = useAnnotationsStore((s) => s.clearAllDimmedLocations);
  const clearLocationsByTag = useAnnotationsStore((s) => s.clearLocationsByTag);
  const clearAllLocationAnnotations = useAnnotationsStore((s) => s.clearAllLocationAnnotations);
  const statusColors = useSettingsStore((s) => s.statusColors);
  const tagColors = useSettingsStore((s) => s.tagColors);
  const [pending, setPending] = useState<Pending | null>(null);

  const summary = useMemo(() => {
    const statusCounts = new Map<string, number>();
    const tagCounts = new Map<string, number>();
    let totalTracked = 0;
    let dimmedCount = 0;
    for (const annotation of Object.values(annotations)) {
      totalTracked += 1;
      if (annotation.status !== 'none') {
        statusCounts.set(annotation.status, (statusCounts.get(annotation.status) ?? 0) + 1);
      }
      if (annotation.dimmed) dimmedCount += 1;
      for (const tag of annotation.tags) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }
    const known = [...STATUS_ORDER, ...customStatuses];
    const extra = [...statusCounts.keys()].filter((status) => !known.includes(status));
    const statuses = [...known, ...extra].filter((status) => statusCounts.has(status));
    const tags = [...tagCounts.keys()].sort((a, b) => a.localeCompare(b));
    return { statusCounts, tagCounts, statuses, tags, totalTracked, dimmedCount };
  }, [annotations, customStatuses]);

  const { statusCounts, tagCounts, statuses, tags, totalTracked, dimmedCount } = summary;
  const askConfirm = (target: string, count: number, run: () => void) =>
    setPending({ target, count, run });

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('locations.bulkResetTitle')}</DialogTitle>
            <DialogDescription>{t('locations.bulkResetDesc')}</DialogDescription>
          </DialogHeader>
          {totalTracked === 0 ? (
            <p role="status" className="text-sm text-ochre">
              {t('locations.bulkResetNone')}
            </p>
          ) : (
            <div className="grid gap-3">
              {statuses.length > 0 && (
                <section aria-labelledby="bulk-reset-status" className="grid gap-1.5">
                  <h3 id="bulk-reset-status" className="text-[13px] font-medium text-ochre">
                    {t('locations.bulkResetByStatus')}
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {statuses.map((status) => {
                      const count = statusCounts.get(status) ?? 0;
                      const label = statusLabel(status, t);
                      return (
                        <ResetButton
                          key={status}
                          label={`${label} (${count})`}
                          color={
                            Object.hasOwn(statusColors, status) ? statusColors[status] : undefined
                          }
                          onClick={() =>
                            askConfirm(label, count, () => clearLocationsByStatus(status))
                          }
                        />
                      );
                    })}
                  </div>
                </section>
              )}
              {dimmedCount > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  <ResetButton
                    label={t('locations.bulkResetDimmed', { count: dimmedCount })}
                    onClick={() =>
                      askConfirm(t('locations.onlyDimmed'), dimmedCount, () =>
                        clearAllDimmedLocations(),
                      )
                    }
                  />
                </div>
              )}
              {tags.length > 0 && (
                <section aria-labelledby="bulk-reset-filter" className="grid gap-1.5">
                  <h3 id="bulk-reset-filter" className="text-[13px] font-medium text-ochre">
                    {t('locations.bulkResetByFilter')}
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {tags.map((tag) => {
                      const count = tagCounts.get(tag) ?? 0;
                      return (
                        <ResetButton
                          key={tag}
                          label={`${tag} (${count})`}
                          color={Object.hasOwn(tagColors, tag) ? tagColors[tag] : undefined}
                          onClick={() => askConfirm(tag, count, () => clearLocationsByTag(tag))}
                        />
                      );
                    })}
                  </div>
                </section>
              )}
              <div className="flex flex-wrap gap-1.5 border-t border-rule pt-3">
                <ResetButton
                  label={t('locations.bulkResetAll', { count: totalTracked })}
                  onClick={() =>
                    askConfirm(
                      t('locations.bulkResetAll', { count: totalTracked }),
                      totalTracked,
                      () => clearAllLocationAnnotations(),
                    )
                  }
                />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <AlertDialog open={pending !== null} onOpenChange={(next) => !next && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('locations.bulkResetConfirmTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {pending
                ? t('locations.bulkResetConfirmBody', {
                    target: pending.target,
                    count: pending.count,
                  })
                : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('app.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                pending?.run();
                setPending(null);
              }}
            >
              {t('app.confirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
