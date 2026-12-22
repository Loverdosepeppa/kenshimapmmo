import type { CompositionSource } from '@/data/game/gameFactions';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';
import type { RaceBarSlice } from './raceLabels';

export function RaceCompositionBar({
  slices,
  emptyMessage,
  unknownRaceCount = 0,
  source,
  className,
}: {
  slices: readonly RaceBarSlice[];
  emptyMessage: string;
  unknownRaceCount?: number;
  source?: CompositionSource;
  className?: string;
}) {
  const { t } = useI18n();
  const visible = slices.filter((slice) => slice.percent > 0);
  const sourceBadge =
    source === 'wiki' || source === 'estimated' ? (
      <span
        title={t(
          source === 'wiki' ? 'composition.source.wikiHint' : 'composition.source.estimatedHint',
        )}
        className="inline-flex shrink-0 items-center rounded-[2px] border border-rule px-1.5 text-[12px] leading-5 text-ochre"
      >
        {t(source === 'wiki' ? 'composition.source.wiki' : 'composition.source.estimated')}
      </span>
    ) : null;

  if (visible.length === 0) {
    return (
      <div className={cn('grid gap-1', className)}>
        <p className="m-0 text-sm text-ochre">{emptyMessage}</p>
        {unknownRaceCount > 0 && (
          <p className="m-0 text-[13px] text-ochre">
            {t('composition.unknown', { count: unknownRaceCount })}
          </p>
        )}
      </div>
    );
  }

  const description = visible
    .map((slice) => t('composition.ariaItem', { name: slice.name, percent: slice.percent }))
    .join(', ');

  return (
    <div className={cn('grid gap-2', className)}>
      <div
        role="img"
        aria-label={t('composition.aria', { list: description })}
        className="flex h-2.5 w-full overflow-hidden rounded-full border border-rule bg-ink-surface"
      >
        {visible.map((slice) => (
          <span
            key={slice.raceId}
            className="h-full shrink-0"
            style={{ width: `${slice.percent}%`, backgroundColor: slice.color }}
          />
        ))}
      </div>
      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-x-3 gap-y-1 p-0">
        {visible.map((slice) => (
          <li key={slice.raceId} className="flex min-w-0 items-center gap-1.5 text-[13px]">
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-full border border-rule-strong"
              style={{ backgroundColor: slice.color }}
            />
            <span className="min-w-0 truncate text-sand" title={slice.name}>
              {slice.name}
            </span>
            <span className="ml-auto shrink-0 text-ochre tabular-nums">
              {t('composition.percent', { percent: slice.percent })}
              {slice.count !== undefined && ` (${slice.count})`}
            </span>
          </li>
        ))}
      </ul>
      {(unknownRaceCount > 0 || sourceBadge) && (
        <div className="flex flex-wrap items-center gap-2">
          {sourceBadge}
          {unknownRaceCount > 0 && (
            <span className="text-[13px] text-ochre">
              {t('composition.unknown', { count: unknownRaceCount })}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
