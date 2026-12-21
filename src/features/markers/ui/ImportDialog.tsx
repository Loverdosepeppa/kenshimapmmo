import { FileUp, TriangleAlert } from 'lucide-react';
import { useEffect, useRef, useState, type DragEvent, type RefObject } from 'react';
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { createLocalBackup } from '@/features/multiplayer/data/multiplayerPersistence';
import { useMultiplayerStore } from '@/features/multiplayer/state/multiplayerStore';
import { useAnnotationsStore } from '@/features/user-annotations/state/annotationsStore';
import { useI18n, type MessageKey } from '@/i18n';
import { cn } from '@/lib/utils';
import { exportCurrentMarkers, hasPersonalData } from '../data/exportMarkers';
import {
  IMPORT_MAX_BYTES,
  IMPORT_TOO_LARGE,
  IMPORT_UNREADABLE,
  MAX_IMPORT_MARKERS,
  analyzeImport,
  describeInvalid,
  mergeMarkers,
  type ImportAnalysis,
  type ImportFailure,
} from '../data/importMarkers';
import { focusProgrammatically } from '@/lib/programmaticFocus';
import { useSaveStatus } from '../data/persistence';
import { useMarkersStore } from '../state/markersStore';

type ImportDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported: (message: string) => void;
  returnFocusRef?: RefObject<HTMLElement | null>;
};

type ValidAnalysis = Extract<ImportAnalysis, { ok: true }>;

const hasFiles = (event: DragEvent) =>
  Array.from(event.dataTransfer?.types ?? []).includes('Files');
const allowDrop = (event: DragEvent) => event.preventDefault();

const MAX_MB = IMPORT_MAX_BYTES / (1024 * 1024);

function failureKey(failure: ImportFailure): MessageKey {
  switch (failure.code) {
    case 'fileTooLarge':
      return 'import.fileTooLarge';
    case 'invalidJson':
      return 'import.invalidJson';
    case 'unsupportedVersion':
      return 'import.unsupportedVersion';
    case 'tooManyMarkers':
      return 'import.tooManyMarkers';
    default:
      return 'import.invalidFormat';
  }
}

function Preview({ analysis }: { analysis: ImportAnalysis }) {
  const { t } = useI18n();
  if (!analysis.ok) {
    return (
      <p role="alert" className="flex items-start gap-2 text-sm text-sand">
        <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-rust" />
        {t(failureKey(analysis), {
          maxMb: MAX_MB,
          max: MAX_IMPORT_MARKERS,
          version: analysis.version ?? '',
        })}
      </p>
    );
  }
  const { lines, more } = describeInvalid(analysis.invalid);
  const invalidTotal =
    analysis.invalid.length + analysis.invalidPlayerCount + analysis.invalidFactionCount;
  return (
    <div className="grid gap-2">
      <ul className="m-0 grid list-none gap-0.5 p-0 text-sm text-sand tabular-nums">
        <li>{t('import.summary.new', { count: analysis.newCount })}</li>
        <li>
          {t('import.summary.existing', {
            count: analysis.conflictCount,
            newer: analysis.newerCount,
          })}
        </li>
        {analysis.nearDuplicateCount > 0 && (
          <li>{t('import.summary.nearDuplicates', { count: analysis.nearDuplicateCount })}</li>
        )}
        {invalidTotal > 0 && <li>{t('import.summary.invalid', { count: invalidTotal })}</li>}
        {!hasPersonalData(analysis) && <li>{t('import.summary.empty')}</li>}
      </ul>
      {lines.length > 0 && (
        <ul
          aria-label={t('import.summary.invalid', { count: invalidTotal })}
          className="m-0 grid max-h-40 list-none gap-1 overflow-y-auto rounded-sm border border-rule bg-ink p-2 text-[13px] break-words text-ochre"
        >
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
          {more > 0 && <li>{t('import.summary.moreInvalid', { count: more })}</li>}
        </ul>
      )}
    </div>
  );
}
function ImportDialogBody({
  onClose,
  onImported,
}: {
  onClose: () => void;
  onImported: (message: string) => void;
}) {
  const [fileName, setFileName] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<ImportAnalysis | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [exporting, setExporting] = useState(false);
  const unreadableCount = useSaveStatus().rejectedCount;
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLButtonElement>(null);
  const request = useRef(0);

  const importable: ValidAnalysis | null =
    analysis?.ok && hasPersonalData(analysis) ? analysis : null;

  async function readFile(file: File) {
    const current = (request.current += 1);
    setFileName(file.name);
    setAnalysis(null);
    let result: ImportAnalysis;
    if (file.size > IMPORT_MAX_BYTES) {
      result = { ok: false, code: 'fileTooLarge', error: IMPORT_TOO_LARGE };
    } else {
      try {
        result = analyzeImport(await file.text(), useMarkersStore.getState().markers);
      } catch {
        result = { ok: false, code: 'invalidJson', error: IMPORT_UNREADABLE };
      }
    }
    if (current === request.current) setAnalysis(result);
  }

  function onPick(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void readFile(file);
  }

  function onDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setDragOver(false);
    const file = event.dataTransfer.files[0];
    if (file) void readFile(file);
  }

  function merge() {
    if (!importable) return;
    const { markers, upsertMany, hydrateCustomFilters } = useMarkersStore.getState();
    const winners = mergeMarkers(markers, importable.markers);
    if (winners.length > 0) upsertMany(winners);
    hydrateCustomFilters(importable.customFilters);
    useAnnotationsStore
      .getState()
      .mergeFromImport(importable.customStatuses, importable.locationAnnotations);
    useMultiplayerStore.getState().mergeFromImport(importable.players, importable.factions);
    onImported(t('import.done.merged', { count: winners.length }));
    onClose();
  }

  async function replace() {
    if (!importable) return;
    await createLocalBackup(t('backups.autoBeforeReplace')).catch(() => null);
    const { replaceAll, hydrateCustomFilters } = useMarkersStore.getState();
    replaceAll(importable.markers);
    hydrateCustomFilters(importable.customFilters);
    useAnnotationsStore
      .getState()
      .replaceFromImport(importable.customStatuses, importable.locationAnnotations);
    useMultiplayerStore.getState().replaceFromImport(importable.players, importable.factions);
    onImported(t('import.done.replaced', { count: importable.markers.length }));
    onClose();
  }

  async function exportFirst() {
    setExporting(true);
    await exportCurrentMarkers().catch(() => undefined);
    setExporting(false);
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('import.title')}</DialogTitle>
        <DialogDescription>{t('import.description')}</DialogDescription>
      </DialogHeader>

      <input
        ref={inputRef}
        type="file"
        accept=".json,application/json"
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
        onChange={onPick}
      />
      <button
        type="button"
        data-drag-over={dragOver ? 'true' : undefined}
        onClick={() => inputRef.current?.click()}
        onDragEnter={(event) => {
          if (hasFiles(event)) setDragOver(true);
        }}
        onDragOver={(event) => {
          allowDrop(event);
          if (hasFiles(event)) setDragOver(true);
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragOver(false);
        }}
        onDrop={onDrop}
        className={cn(
          'flex w-full cursor-pointer flex-col items-center gap-1.5 rounded-lg border border-dashed border-rule bg-ink px-4 py-6 text-sm text-sand outline-none hover:bg-rule focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sand',
          dragOver && 'border-solid border-rust',
        )}
      >
        <FileUp aria-hidden className="pointer-events-none size-5 text-ochre" />
        <span className="pointer-events-none font-medium">{t('import.chooseFile')}</span>
        <span className="pointer-events-none text-[13px] text-ochre">
          {t('import.dropHint', { maxMb: MAX_MB })}
        </span>
      </button>

      <div aria-live="polite" className="grid gap-2 empty:sr-only">
        {fileName !== null && <p className="text-[13px] break-all text-sand">{fileName}</p>}
        {analysis && <Preview analysis={analysis} />}
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          {t('app.cancel')}
        </Button>
        <Button
          ref={replaceRef}
          variant="outline"
          disabled={!importable}
          onClick={() => setConfirming(true)}
        >
          {t('import.mode.replace')}
        </Button>
        <Button disabled={!importable} onClick={merge}>
          {t('import.mode.merge')}
        </Button>
      </DialogFooter>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent
          className="sm:max-w-md"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (replaceRef.current) focusProgrammatically(replaceRef.current);
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>{t('import.replaceConfirm.title')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('import.replaceConfirm.body')}
              {unreadableCount > 0 && (
                <> {t('import.replaceConfirm.unreadable', { count: unreadableCount })}</>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-wrap">
            <Button variant="outline" disabled={exporting} onClick={() => void exportFirst()}>
              {t('import.replaceConfirm.exportFirst')}
            </Button>
            <AlertDialogCancel>{t('app.cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={() => void replace()}>
              {t('import.replaceConfirm.confirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function ImportDialog({
  open,
  onOpenChange,
  onImported,
  returnFocusRef,
}: ImportDialogProps) {
  useEffect(() => {
    if (!open) return;
    const block = (event: Event) => event.preventDefault();
    window.addEventListener('dragover', block);
    window.addEventListener('drop', block);
    return () => {
      window.removeEventListener('dragover', block);
      window.removeEventListener('drop', block);
    };
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onDragOver={allowDrop}
        onDrop={allowDrop}
        onCloseAutoFocus={(event) => {
          const target = returnFocusRef?.current;
          if (!target) return;
          event.preventDefault();
          focusProgrammatically(target);
        }}
      >
        <ImportDialogBody onClose={() => onOpenChange(false)} onImported={onImported} />
      </DialogContent>
    </Dialog>
  );
}
