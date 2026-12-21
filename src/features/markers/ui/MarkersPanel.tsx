import { ChevronDown, FilterX, Plus, X } from 'lucide-react';
import {
  memo,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import {
  cleanStatusName,
  MAX_STATUS_NAME_LENGTH,
} from '@/features/user-annotations/model/annotations';
import { useAnnotationsStore } from '@/features/user-annotations/state/annotationsStore';
import { useI18n, type MessageKey } from '@/i18n';
import { focusProgrammatically } from '@/lib/programmaticFocus';
import { indexOfTarget, useRouteSelectionStore } from '@/lib/routeSelectionStore';
import { isImeComposing } from '@/lib/shortcuts/guards';
import { cn } from '@/lib/utils';
import { useRenderCount } from '@/map/debug/renderCounts';
import { MAX_CATEGORY_NAME_LENGTH, cleanCategoryName } from '../model/customCategories';
import { cleanFilterName } from '../model/customFilters';
import {
  SORT_KEYS,
  activeFilterCount,
  countBy,
  countByTag,
  filterMarkers,
  hasActiveFilters,
  matchesFilters,
  normalizeText,
  type MarkerFilters,
  type MarkerSort,
} from '../model/filterMarkers';
import {
  MARKER_CATEGORIES,
  MARKER_STATUSES,
  MAX_TAG_LENGTH,
  type UserMarker,
} from '../model/marker';
import { useMarkersStore } from '../state/markersStore';
import { shownSheetId } from '../state/visibleMarkers';
import { ColorDot } from './ColorSwatch';
import { categoryKey, categoryLabel, statusLabel } from './markerLabels';
import { openAndCenterMarker } from './openAndCenterMarker';
import { ShapeGlyph } from './ShapeGlyph';

const NO_VALUES: ReadonlySet<never> = new Set();
const NAVIGATION_KEYS = ['ArrowDown', 'ArrowUp', 'Home', 'End'];

type Facet = 'category' | 'status' | 'tag';

function facetCounts(
  all: readonly UserMarker[],
  filters: MarkerFilters,
  key: Facet,
): Record<string, number> {
  const facet =
    key === 'category'
      ? { ...filters, categories: NO_VALUES }
      : key === 'status'
        ? { ...filters, statuses: NO_VALUES }
        : { ...filters, tags: NO_VALUES };
  const query = normalizeText(filters.query);
  const visible = all.filter((marker) => matchesFilters(marker, facet, query));
  return key === 'tag' ? countByTag(visible) : countBy(visible, key);
}

type FilterOption<T extends string> = {
  id: T;
  label: string;
  color?: string;
  removeLabel?: string;
};

function colorOf(map: Readonly<Record<string, string>>, key: string): string | undefined {
  return Object.hasOwn(map, key) ? map[key] : undefined;
}

function FilterGroup<T extends string>({
  legend,
  options,
  selected,
  counts,
  onToggle,
  onRemove,
  header,
}: {
  legend: string;
  options: readonly FilterOption<T>[];
  selected: ReadonlySet<T>;
  counts: Record<string, number>;
  onToggle(id: T): void;
  onRemove?(id: T): void;
  header?: ReactNode;
}) {
  const uid = useId();
  const { t } = useI18n();
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-0.5 p-0 text-[13px] font-medium text-ochre">{legend}</legend>
      {header}
      {options.map((option) => {
        const id = `${uid}-${option.id}`;
        const count = counts[option.id] ?? 0;
        return (
          <div key={option.id} className="flex min-h-7 items-center gap-2">
            <Checkbox
              id={id}
              checked={selected.has(option.id)}
              aria-describedby={`${id}-count`}
              onCheckedChange={() => onToggle(option.id)}
            />
            {option.color !== undefined && <ColorDot color={option.color} />}
            <Label
              htmlFor={id}
              className="flex-1 cursor-pointer py-1 text-sm font-normal break-words text-sand"
            >
              {option.label}
            </Label>
            <span aria-hidden="true" className="text-[13px] text-ochre tabular-nums">
              {count}
            </span>
            <span id={`${id}-count`} className="sr-only">
              {t('markers.countUnit', { count })}
            </span>
            {onRemove && option.removeLabel !== undefined && (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={option.removeLabel}
                title={option.removeLabel}
                className="text-ochre"
                onClick={() => onRemove(option.id)}
              >
                <X />
              </Button>
            )}
          </div>
        );
      })}
    </fieldset>
  );
}

function NameAdder({
  placeholder,
  addLabel,
  maxLength,
  clean,
  onAdd,
}: {
  placeholder: string;
  addLabel: string;
  maxLength: number;
  clean(raw: string): string | null;
  onAdd(name: string): boolean;
}) {
  const [draft, setDraft] = useState('');

  const submit = () => {
    if (clean(draft) === null) return;
    if (onAdd(draft)) setDraft('');
  };

  return (
    <div className="mb-1 flex items-center gap-1">
      <Input
        autoComplete="off"
        maxLength={maxLength}
        placeholder={placeholder}
        aria-label={placeholder}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (isImeComposing(event) || event.key !== 'Enter') return;
          event.preventDefault();
          submit();
        }}
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={addLabel}
        title={addLabel}
        disabled={clean(draft) === null}
        onClick={submit}
      >
        <Plus />
      </Button>
    </div>
  );
}

function CustomFilterGroup({
  names,
  colors,
  selected,
  counts,
  onToggle,
  onAdd,
  onRemove,
}: {
  names: readonly string[];
  colors: Readonly<Record<string, string>>;
  selected: ReadonlySet<string>;
  counts: Record<string, number>;
  onToggle(name: string): void;
  onAdd(name: string): boolean;
  onRemove(name: string): void;
}) {
  const uid = useId();
  const { t } = useI18n();
  const [draft, setDraft] = useState('');

  const submit = () => {
    if (cleanFilterName(draft) === null) return;
    if (onAdd(draft)) setDraft('');
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isImeComposing(event) || event.key !== 'Enter') return;
    event.preventDefault();
    submit();
  };

  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-0.5 p-0 text-[13px] font-medium text-ochre">
        {t('markers.customFilters')}
      </legend>
      <div className="mb-1 flex items-center gap-1">
        <Input
          autoComplete="off"
          maxLength={MAX_TAG_LENGTH}
          placeholder={t('markers.customFilterPlaceholder')}
          aria-label={t('markers.customFilterPlaceholder')}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={t('markers.customFilterAdd')}
          title={t('markers.customFilterAdd')}
          disabled={cleanFilterName(draft) === null}
          onClick={submit}
        >
          <Plus />
        </Button>
      </div>
      {names.length === 0 && (
        <p className="m-0 text-[13px] text-ochre">{t('markers.customFilterEmpty')}</p>
      )}
      {names.map((name) => {
        const id = `${uid}-${name}`;
        const count = counts[name] ?? 0;
        const color = colorOf(colors, name);
        return (
          <div key={name} className="flex min-h-7 items-center gap-2">
            <Checkbox
              id={id}
              checked={selected.has(name)}
              aria-describedby={`${id}-count`}
              onCheckedChange={() => onToggle(name)}
            />
            {color !== undefined && <ColorDot color={color} />}
            <Label
              htmlFor={id}
              className="flex-1 cursor-pointer py-1 text-sm font-normal break-words text-sand"
            >
              {name}
            </Label>
            <span aria-hidden="true" className="text-[13px] text-ochre tabular-nums">
              {count}
            </span>
            <span id={`${id}-count`} className="sr-only">
              {t('markers.countUnit', { count })}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={t('markers.customFilterRemove', { name })}
              title={t('markers.customFilterRemove', { name })}
              className="text-ochre"
              onClick={() => onRemove(name)}
            >
              <X />
            </Button>
          </div>
        );
      })}
    </fieldset>
  );
}

const ResultRow = memo(function ResultRow({
  marker,
  selected,
  tabbable,
  statusColors,
  tagColors,
  onFocusRow,
}: {
  marker: UserMarker;
  selected: boolean;
  tabbable: boolean;
  statusColors: Readonly<Record<string, string>>;
  tagColors: Readonly<Record<string, string>>;
  onFocusRow(id: string): void;
}) {
  useRenderCount('MarkerRow');
  const { t } = useI18n();
  const routeIndex = useRouteSelectionStore((s) =>
    indexOfTarget(s.points, { kind: 'marker', id: marker.id }),
  );
  const statusColor = colorOf(statusColors, marker.status);
  const tagDots = marker.tags.flatMap((tag) => {
    const color = colorOf(tagColors, tag);
    return color === undefined ? [] : [{ tag, color }];
  });
  return (
    <li>
      <button
        type="button"
        data-marker-row={marker.id}
        aria-current={selected ? 'true' : undefined}
        tabIndex={tabbable ? 0 : -1}
        onFocus={() => onFocusRow(marker.id)}
        onClick={(event) => {
          const route = useRouteSelectionStore.getState();
          if (event.ctrlKey || event.metaKey || route.modeActive) {
            route.togglePoint({ kind: 'marker', id: marker.id });
            return;
          }
          openAndCenterMarker(marker.id);
        }}
        className="flex w-full items-center gap-2.5 rounded-[2px] border-l-2 border-transparent px-2 py-1 text-left outline-none hover:bg-ink focus-visible:ring-2 focus-visible:ring-ring aria-[current=true]:border-rust aria-[current=true]:bg-ink"
      >
        <ShapeGlyph
          shape={marker.shape}
          color={marker.color}
          size={16}
          icon={marker.icon}
          iconColor={marker.iconColor}
        />
        <span className="grid min-w-0 flex-1">
          <span className="truncate text-sm leading-tight text-sand">{marker.name}</span>
          <span className="flex flex-wrap items-center gap-x-1 text-[13px] leading-tight break-words text-ochre">
            <span>{categoryLabel(marker.category, t)} ·</span>
            {statusColor !== undefined && marker.status !== 'none' && (
              <ColorDot color={statusColor} />
            )}
            <span>{statusLabel(marker.status, t)}</span>
            {tagDots.map(({ tag, color }) => (
              <ColorDot key={tag} color={color} />
            ))}
          </span>
        </span>
        {routeIndex >= 0 && (
          <span
            aria-hidden="true"
            className="shrink-0 text-[13px] font-medium text-rust tabular-nums"
          >
            {routeIndex + 1}
          </span>
        )}
      </button>
    </li>
  );
});

export function MarkersPanel({ active = true }: { active?: boolean }) {
  const markers = useMarkersStore((s) => s.markers);
  const filters = useMarkersStore((s) => s.filters);
  const customFilters = useMarkersStore((s) => s.customFilters);
  const selectedId = useMarkersStore((s) => shownSheetId(s.sheet));
  const setQuery = useMarkersStore((s) => s.setQuery);
  const toggleCategory = useMarkersStore((s) => s.toggleCategory);
  const toggleStatus = useMarkersStore((s) => s.toggleStatus);
  const toggleTagFilter = useMarkersStore((s) => s.toggleTagFilter);
  const setSortBy = useMarkersStore((s) => s.setSortBy);
  const addCustomFilter = useMarkersStore((s) => s.addCustomFilter);
  const removeCustomFilter = useMarkersStore((s) => s.removeCustomFilter);
  const customCategories = useMarkersStore((s) => s.customCategories);
  const addCustomCategory = useMarkersStore((s) => s.addCustomCategory);
  const removeCustomCategory = useMarkersStore((s) => s.removeCustomCategory);
  const resetFilters = useMarkersStore((s) => s.resetFilters);
  const customStatuses = useAnnotationsStore((s) => s.customStatuses);
  const addCustomStatus = useAnnotationsStore((s) => s.addCustomStatus);
  const removeCustomStatus = useAnnotationsStore((s) => s.removeCustomStatus);
  const statusColors = useSettingsStore((s) => s.statusColors);
  const tagColors = useSettingsStore((s) => s.tagColors);
  const { t } = useI18n();

  const [open, setOpen] = useState(false);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const panelId = useId();
  const sortId = useId();

  const all = useMemo(() => Object.values(markers), [markers]);
  const results = useMemo(() => filterMarkers(all, filters), [all, filters]);
  const categoryCounts = useMemo(() => facetCounts(all, filters, 'category'), [all, filters]);
  const statusCounts = useMemo(() => facetCounts(all, filters, 'status'), [all, filters]);
  const tagCounts = useMemo(() => facetCounts(all, filters, 'tag'), [all, filters]);
  const categoryOptions = useMemo(
    () => [
      ...MARKER_CATEGORIES.map(({ id }): FilterOption<string> => ({
        id,
        label: t(categoryKey(id)),
      })),
      ...customCategories.map((name) => ({
        id: name,
        label: name,
        removeLabel: t('markers.customCategoryRemove', { name }),
      })),
    ],
    [t, customCategories],
  );
  const statusOptions = useMemo(
    () => [
      ...MARKER_STATUSES.map(({ id }) => ({
        id,
        label: statusLabel(id, t),
        color: id === 'none' ? undefined : colorOf(statusColors, id),
      })),
      ...customStatuses.map((name) => ({
        id: name,
        label: name,
        color: colorOf(statusColors, name),
        removeLabel: t('markers.customStatusRemove', { name }),
      })),
    ],
    [t, customStatuses, statusColors],
  );

  const removeStatus = (name: string) => {
    if (filters.statuses.has(name)) toggleStatus(name);
    removeCustomStatus(name);
  };

  const filterCount = activeFilterCount(filters);
  const total = all.length;
  const tabbableId = [focusedId, selectedId].find((id) => results.some((m) => m.id === id));
  const onFocusRow = useCallback((id: string) => setFocusedId(id), []);

  useEffect(() => {
    // Un onglet masqué ne peut pas défiler : la ligne est ramenée dans la vue quand il redevient visible.
    if (selectedId === null || !active) return;
    const row = [
      ...(listRef.current?.querySelectorAll<HTMLElement>('[data-marker-row]') ?? []),
    ].find((element) => element.dataset.markerRow === selectedId);
    row?.scrollIntoView?.({ block: 'nearest' });
  }, [selectedId, active]);

  const onSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isImeComposing(event)) return;
    if (event.key !== 'Escape' || filters.query === '') return;
    event.preventDefault();
    setQuery('');
  };

  const onListKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    if (!NAVIGATION_KEYS.includes(event.key)) return;
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const items = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button')];
    const index = items.findIndex((item) => item === document.activeElement);
    if (index === -1) return;
    event.preventDefault();
    const last = items.length - 1;
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? last
          : Math.min(last, Math.max(0, index + (event.key === 'ArrowDown' ? 1 : -1)));
    const target = items[next];
    if (target) focusProgrammatically(target, { scroll: true });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
      <div className="relative shrink-0">
        <Input
          ref={searchRef}
          data-registry-search=""
          type="search"
          placeholder={t('markers.searchPlaceholder')}
          aria-label={t('markers.searchAria')}
          autoComplete="off"
          value={filters.query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onSearchKeyDown}
          className="pr-8 [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none"
        />
        {filters.query !== '' && (
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={t('locations.clearSearch')}
            className="absolute top-1 right-1"
            onClick={() => {
              setQuery('');
              if (searchRef.current) focusProgrammatically(searchRef.current);
            }}
          >
            <X />
          </Button>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={open}
          aria-controls={panelId}
          className="min-w-0 flex-1 justify-between px-2"
          onClick={() => setOpen((value) => !value)}
        >
          {filterCount > 0
            ? t('markers.filtersCount', { count: filterCount })
            : t('markers.filters')}
          <ChevronDown aria-hidden="true" className={cn(!open && '-rotate-90')} />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          aria-label={t('markers.resetFiltersAria')}
          disabled={!hasActiveFilters(filters)}
          className="shrink-0 px-2"
          onClick={resetFilters}
        >
          <FilterX />
          {t('app.reset')}
        </Button>
      </div>
      <div
        id={panelId}
        hidden={!open}
        data-slot="markers-filters-body"
        className="scrollbar-themed max-h-[clamp(7rem,16vh,20rem)] shrink-0 overflow-y-auto overscroll-contain pr-1"
      >
        <div className="grid gap-3 px-2 pb-1">
          <div className="grid gap-1.5">
            <Label htmlFor={sortId} className="text-[13px] font-medium text-ochre">
              {t('markers.sortLabel')}
            </Label>
            <Select
              value={filters.sortBy}
              onValueChange={(value) => setSortBy(value as MarkerSort)}
            >
              <SelectTrigger id={sortId}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SORT_KEYS.map((key) => (
                  <SelectItem key={key} value={key}>
                    {t(`markers.sort.${key}` as MessageKey)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <FilterGroup
            legend={t('markers.categories')}
            options={categoryOptions}
            selected={filters.categories}
            counts={categoryCounts}
            onToggle={toggleCategory}
            onRemove={removeCustomCategory}
            header={
              <NameAdder
                placeholder={t('markers.customCategoryPlaceholder')}
                addLabel={t('markers.customCategoryAdd')}
                maxLength={MAX_CATEGORY_NAME_LENGTH}
                clean={cleanCategoryName}
                onAdd={addCustomCategory}
              />
            }
          />
          <FilterGroup
            legend={t('markers.statuses')}
            options={statusOptions}
            selected={filters.statuses}
            counts={statusCounts}
            onToggle={toggleStatus}
            onRemove={removeStatus}
            header={
              <NameAdder
                placeholder={t('markers.customStatusPlaceholder')}
                addLabel={t('markers.customStatusAdd')}
                maxLength={MAX_STATUS_NAME_LENGTH}
                clean={cleanStatusName}
                onAdd={addCustomStatus}
              />
            }
          />
          <CustomFilterGroup
            names={customFilters}
            colors={tagColors}
            selected={filters.tags}
            counts={tagCounts}
            onToggle={toggleTagFilter}
            onAdd={addCustomFilter}
            onRemove={removeCustomFilter}
          />
        </div>
      </div>

      {total === 0 ? (
        <p>{t('markers.noneYet')}</p>
      ) : (
        <>
          <p role="status" className="shrink-0 text-[13px] text-ochre">
            {t('markers.countOfTotal', { count: results.length, total })}
          </p>
          {results.length === 0 ? (
            <p>{t('markers.empty')}</p>
          ) : (
            <ScrollArea className="min-h-0 flex-1">
              <ul
                ref={listRef}
                aria-label={t('markers.listAria')}
                className="m-0 grid list-none gap-px p-0.5 pr-1"
                onKeyDown={onListKeyDown}
                onBlur={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) setFocusedId(null);
                }}
              >
                {results.map((marker, index) => (
                  <ResultRow
                    key={marker.id}
                    marker={marker}
                    selected={marker.id === selectedId}
                    tabbable={tabbableId === undefined ? index === 0 : marker.id === tabbableId}
                    statusColors={statusColors}
                    tagColors={tagColors}
                    onFocusRow={onFocusRow}
                  />
                ))}
              </ul>
            </ScrollArea>
          )}
        </>
      )}
    </div>
  );
}
