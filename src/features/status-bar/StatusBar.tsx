import { TriangleAlert } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useConflictStore } from '@/features/markers/data/conflictStore';
import { useSaveStatus } from '@/features/markers/data/persistence';
import { useI18n } from '@/i18n';
import { useNoticeStore } from '@/lib/transientNotice';
import { cn } from '@/lib/utils';
import { useMapImage, type MapImageState } from '@/map/useMapImage';
import { formatZoom, viewportBridge, type ViewState } from '@/map/viewport/viewportBridge';

function DetailedStatus({
  lines,
  className,
  children,
}: {
  lines: readonly string[];
  className?: string;
  children: React.ReactNode;
}) {
  const classes = cn('flex items-center gap-1.5', className);
  if (lines.length === 0) return <span className={classes}>{children}</span>;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          className={cn(
            classes,
            'rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring',
          )}
        >
          {children}
          <span className="sr-only">
            {lines.map((line, index) => (
              <span key={`${index}-${line}`} className="block">
                {line}
              </span>
            ))}
          </span>
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" className="flex-col items-start gap-0.5">
        {lines.map((line, index) => (
          <span key={`${index}-${line}`}>{line}</span>
        ))}
      </TooltipContent>
    </Tooltip>
  );
}

function SaveStatusIndicator() {
  const { state, messages, summary, notice, rejectedCount, rejectedReasons } = useSaveStatus();
  const openConflictPrompt = useConflictStore((s) => s.openPrompt);
  const { t, tx } = useI18n();
  const message = messages.map(tx).join(' ');

  const saveLabel =
    state === 'saving'
      ? t('status.saving')
      : state === 'saved'
        ? t('status.saved')
        : state === 'error'
          ? t('status.saveError')
          : state === 'conflict'
            ? t('status.conflict')
            : null;

  return (
    <span className="ml-auto flex shrink-0 items-center gap-4">
      <span
        data-slot="save-status"
        role="status"
        aria-live="polite"
        className="flex items-center gap-4"
      >
        {rejectedCount > 0 && (
          <DetailedStatus lines={(rejectedReasons ?? []).map(tx)} className="text-sand">
            {t('status.rejectedCount', { count: rejectedCount })}
          </DetailedStatus>
        )}
        {saveLabel && (
          <DetailedStatus
            lines={message ? [message] : []}
            className={state === 'error' || state === 'conflict' ? 'text-sand' : undefined}
          >
            {(state === 'error' || state === 'conflict') && (
              <TriangleAlert aria-hidden className="size-3.5 text-rust" />
            )}
            {saveLabel}
            {summary && (
              <>
                <span aria-hidden>—</span>
                <span className="text-ochre">{tx(summary)}</span>
              </>
            )}
          </DetailedStatus>
        )}
        {notice && <span className="text-ochre">{tx(notice)}</span>}
      </span>
      {state === 'conflict' && (
        <Button variant="outline" size="xs" onClick={openConflictPrompt}>
          {t('status.resolve')}
        </Button>
      )}
    </span>
  );
}

export function StatusBar() {
  const mapImage = useMapImage();
  const notice = useNoticeStore((s) => s.message);
  const { t } = useI18n();
  const zoomRef = useRef<HTMLOutputElement>(null);

  const backgroundLabel = (state: MapImageState): string => {
    if (state.status === 'loading') return t('status.mapLoading');
    if (state.status === 'error') return t('status.mapUnavailable');
    if (state.image.isPlaceholder) return t('status.mapPlaceholder');
    return t('status.mapName', { name: state.image.mapName });
  };

  useEffect(() => {
    const write = (view: ViewState | null) => {
      if (zoomRef.current) zoomRef.current.textContent = view ? formatZoom(view.scale) : '—';
    };
    write(viewportBridge.get());
    return viewportBridge.subscribe(write);
  }, []);

  return (
    <footer
      data-slot="status-bar"
      aria-label={t('status.aria')}
      className="col-span-full flex h-7 items-center gap-4 border-t border-rule bg-ink-raised px-3 text-xs text-ochre"
    >
      <span className="flex min-w-0 items-center">
        <span className="shrink-0">{backgroundLabel(mapImage)}</span>
        <span
          data-slot="transient-notice"
          role="status"
          aria-live="polite"
          title={notice || undefined}
          className={cn('min-w-0 truncate text-sand', notice && 'pl-4')}
        >
          {notice}
        </span>
      </span>
      <SaveStatusIndicator />
      <span className="flex shrink-0 items-center gap-1.5">
        {t('map.zoomLabel')}
        <output
          ref={zoomRef}
          aria-label={t('map.zoomLevelAria')}
          aria-live="off"
          className="text-sand"
        />
      </span>
    </footer>
  );
}
