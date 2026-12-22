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
import { evictionNotice } from '@/features/multiplayer/data/multiplayerPersistence';
import { useI18n, type MessageKey } from '@/i18n';
import { logDevError } from '@/lib/devLog';
import { showNotice } from '@/lib/transientNotice';
import { cn } from '@/lib/utils';
import { applyImportMerge, applyImportReplace, type ValidImport } from '../data/applyImport';
import { exportCurrentMarkers, hasPersonalData } from '../data/exportMarkers';
import {
  IMPORT_MAX_BYTES,
  MAX_IMPORT_MARKERS,
  analyzeImport,
  describeInvalid,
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
  const { t, tx } = useI18n();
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
    analysis.invalid.length +
    analysis.invalidPlayerCount +
    analysis.invalidFactionCount +
    analysis.invalidCustomRaceCount +
    analysis.invalidDiplomacyRelationCount +
    analysis.invalidAnnotationCount;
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
          {lines.map((line, index) => (
            <li key={index}>{tx(line)}</li>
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
  const [exportFailed, setExportFailed] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [backupFailed, setBackupFailed] = useState(false);
  const unreadableCount = useSaveStatus().rejectedCount;
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLButtonElement>(null);
  const request = useRef(0);

  const importable: ValidImport | null =
    analysis?.ok && hasPersonalData(analysis) ? analysis : null;

  async function readFile(file: File) {
    const current = (request.current += 1);
    setFileName(file.name);
    setAnalysis(null);
    let result: ImportAnalysis;
    if (file.size > IMPORT_MAX_BYTES) {
      result = { ok: false, code: 'fileTooLarge' };
    } else {
      try {
        result = analyzeImport(await file.text(), useMarkersStore.getState().markers);
      } catch (error) {
        logDevError('lecture du fichier importé', error);
        result = { ok: false, code: 'invalidJson' };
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
    const count = applyImportMerge(importable);
    onImported(t('import.done.merged', { count }));
    onClose();
  }

  async function replace() {
    if (!importable || replacing) return;
    setReplacing(true);
    // Après un premier échec de la sauvegarde automatique, une seconde confirmation remplace sans elle.
    const outcome = await applyImportReplace(importable, {
      backupName: t('backups.autoBeforeReplace'),
      withoutBackup: backupFailed,
    });
    if (!outcome.ok) {
      setBackupFailed(true);
      setReplacing(false);
      showNotice(t('import.replaceConfirm.backupFailed'));
      return;
    }
    const done = t('import.done.replaced', { count: importable.markers.length });
    const evicted = evictionNotice(outcome.evicted);
    onImported(evicted ? `${done} ${evicted}` : done);
    setConfirming(false);
    onClose();
  }

  async function exportFirst() {
    setExporting(true);
    setExportFailed(false);
    try {
      await exportCurrentMarkers();
    } catch {
      setExportFailed(true);
      showNotice(t('import.replaceConfirm.exportFailed'));
    } finally {
      setExporting(false);
    }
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
          onClick={() => {
            setBackupFailed(false);
            setExportFailed(false);
            setConfirming(true);
          }}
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
          {(backupFailed || exportFailed) && (
            <div role="alert" className="grid gap-1 text-sm text-sand">
              {backupFailed && (
                <p className="flex items-start gap-2">
                  <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-rust" />
                  {t('import.replaceConfirm.backupFailed')}
                </p>
              )}
              {exportFailed && (
                <p className="flex items-start gap-2">
                  <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-rust" />
                  {t('import.replaceConfirm.exportFailed')}
                </p>
              )}
            </div>
          )}
          <AlertDialogFooter className="flex-wrap">
            <Button variant="outline" disabled={exporting} onClick={() => void exportFirst()}>
              {t('import.replaceConfirm.exportFirst')}
            </Button>
            <AlertDialogCancel>{t('app.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              disabled={replacing}
              onClick={(event) => {
                event.preventDefault();
                void replace();
              }}
            >
              {backupFailed
                ? t('import.replaceConfirm.confirmWithoutBackup')
                : t('import.replaceConfirm.confirm')}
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
