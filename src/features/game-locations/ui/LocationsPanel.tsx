import { ChevronDown, FilterX, RotateCcw, X } from 'lucide-react';
import {
  lazy,
  memo,
  Suspense,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { GAME_CATEGORIES } from '@/data/game/categories';
import {
  displayGameFactionName,
  GAME_FACTIONS,
  getGameFactionLocationCount,
  type GameFactionTier,
} from '@/data/game/gameFactions';
import { GAME_LOCATIONS, type LoadedGameLocation } from '@/data/game/loadLocations';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import { useAnnotationsStore } from '@/features/user-annotations/state/annotationsStore';
import { useI18n, type MessageKey } from '@/i18n';
import { useSharedCustomFilters } from '@/lib/customFiltersBridge';
import { focusProgrammatically } from '@/lib/programmaticFocus';
import { indexOfTarget, useRouteSelectionStore } from '@/lib/routeSelectionStore';
import { normalizeText } from '@/lib/normalizeText';
import { isImeComposing } from '@/lib/shortcuts/guards';
import { useOpenedOnce } from '@/lib/useOpenedOnce';
import { cn } from '@/lib/utils';
import { useRenderCount } from '@/map/debug/renderCounts';
import {
  countByCategory,
  displayFactionName,
  displayLocationName,
  filterLocations,
  hasActiveLocationFilters,
  NO_FACTION_FILTER_ID,
  sortLocations,
} from '../model/filterLocations';
import { personalTint } from '../model/personalTint';
import { useGameLocationsStore } from '../state/gameLocationsStore';
import { LocationIcon } from './LocationIcon';
import { openAndCenterLocation } from './openAndCenterLocation';
import { NAMED_BUILTIN_STATUSES, statusLabel } from './statusLabel';

const ResetLocationsTrackingDialog = lazy(() =>
  import('./ResetLocationsTrackingDialog').then((m) => ({
    default: m.ResetLocationsTrackingDialog,
  })),
);

const TOTAL = GAME_LOCATIONS.length;
const CATEGORY_COUNTS = countByCategory(GAME_LOCATIONS);
const NAVIGATION_KEYS = ['ArrowDown', 'ArrowUp', 'Home', 'End'];

function CategoryFilters() {
  const hiddenCategories = useGameLocationsStore((s) => s.hiddenCategories);
  const toggleCategory = useGameLocationsStore((s) => s.toggleCategory);
  const { t } = useI18n();
  const uid = useId();
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="sr-only">{t('locations.categories')}</legend>
      {GAME_CATEGORIES.map((category) => {
        const id = `${uid}-${category.id}`;
        const count = CATEGORY_COUNTS[category.id] ?? 0;
        const empty = count === 0;
        const label = t(`locations.category.${category.id}` as MessageKey);
        return (
          <div
            key={category.id}
            className="grid min-h-6 grid-cols-[1rem_0.875rem_minmax(0,1fr)_auto] items-center gap-x-2"
          >
            <Checkbox
              id={id}
              checked={empty ? false : !hiddenCategories.has(category.id)}
              disabled={empty}
              aria-describedby={`${id}-note`}
              onCheckedChange={() => toggleCategory(category.id)}
            />
            <LocationIcon category={category.id} size={14} className="text-ochre" />
            <div className="min-w-0">
              <Label
                htmlFor={id}
                className={cn(
                  'min-h-6 py-0 text-sm font-normal text-sand',
                  empty ? 'cursor-not-allowed' : 'cursor-pointer',
                )}
              >
                {label}
              </Label>
              {empty && (
                <span data-category-note className="block text-[13px] leading-tight text-ochre">
                  {t('locations.noDataYet')}
                </span>
              )}
            </div>
            <span aria-hidden="true" className="text-[13px] text-ochre tabular-nums">
              {count}
            </span>
            <span id={`${id}-note`} className="sr-only">
              {empty ? `${t('locations.noDataYet')}. ` : ''}
              {t('locations.countUnit', { count })}
            </span>
          </div>
        );
      })}
    </fieldset>
  );
}

function FilterCheck({
  id,
  label,
  checked,
  color,
  disabled,
  count,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  color?: string;
  disabled?: boolean;
  count?: { value: number; label: string };
  onChange(): void;
}) {
  return (
    <div className="flex min-h-6 items-center gap-2">
      <Checkbox id={id} checked={checked} disabled={disabled} onCheckedChange={onChange} />
      {color && (
        <span
          aria-hidden="true"
          className="size-2.5 shrink-0 rounded-full border border-rule-strong"
          style={{ backgroundColor: color }}
        />
      )}
      <Label
        htmlFor={id}
        className="min-h-6 min-w-0 py-0 text-sm font-normal break-words text-sand cursor-pointer"
      >
        {label}
        {count && <span className="sr-only"> ({count.label})</span>}
      </Label>
      {count && (
        <span aria-hidden="true" className="ml-auto shrink-0 text-[13px] text-ochre tabular-nums">
          {count.value}
        </span>
      )}
    </div>
  );
}

const TIER_ORDER: Record<GameFactionTier, number> = { major: 0, minor: 1, environment: 2 };
const NO_FACTION_COUNT = GAME_LOCATIONS.filter((location) => !location.faction?.stringId).length;
const FILTERABLE_FACTIONS = GAME_FACTIONS.filter(
  (faction) => getGameFactionLocationCount(faction.stringId) > 0,
).sort(
  (a, b) =>
    TIER_ORDER[a.tier] - TIER_ORDER[b.tier] ||
    getGameFactionLocationCount(b.stringId) - getGameFactionLocationCount(a.stringId),
);

function GameFactionFilters() {
  const factionIds = useGameLocationsStore((s) => s.factionIds);
  const toggleFactionFilter = useGameLocationsStore((s) => s.toggleFactionFilter);
  const clearFactionFilters = useGameLocationsStore((s) => s.clearFactionFilters);
  const nomenclature = useSettingsStore((s) => s.nomenclature);
  const { locale, t } = useI18n();
  const uid = useId();
  const [search, setSearch] = useState('');
  const [showEnvironment, setShowEnvironment] = useState(false);
  const normalizedSearch = normalizeText(search);

  const rows = FILTERABLE_FACTIONS.flatMap((faction) => {
    const name = displayGameFactionName(faction, nomenclature, locale);
    const selected = factionIds.has(faction.stringId);
    if (faction.tier === 'environment' && !showEnvironment && !selected) return [];
    if (
      normalizedSearch !== '' &&
      !normalizeText(name).includes(normalizedSearch) &&
      !normalizeText(faction.name).includes(normalizedSearch)
    ) {
      return [];
    }
    return [{ faction, name, selected }];
  });
  const noFactionLabel = t('locations.noFaction');
  const showNoFaction =
    NO_FACTION_COUNT > 0 &&
    (showEnvironment || factionIds.has(NO_FACTION_FILTER_ID)) &&
    (normalizedSearch === '' || normalizeText(noFactionLabel).includes(normalizedSearch));

  return (
    <fieldset className="m-0 mt-2 grid min-w-0 gap-1 border-0 p-0">
      <legend className="mb-0.5 p-0 text-[13px] font-medium text-ochre">
        {t('locations.gameFactions')}
      </legend>
      <div className="flex items-center gap-1">
        <Input
          type="search"
          value={search}
          placeholder={t('locations.gameFactionsSearch')}
          aria-label={t('locations.gameFactionsSearch')}
          autoComplete="off"
          className="h-7 min-w-0 flex-1 text-sm [&::-webkit-search-cancel-button]:appearance-none"
          onChange={(event) => setSearch(event.target.value)}
          onKeyDown={(event) => {
            if (isImeComposing(event) || event.key !== 'Escape' || search === '') return;
            event.preventDefault();
            setSearch('');
          }}
        />
        {factionIds.size > 0 && (
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={t('locations.gameFactionsClear')}
            title={t('locations.gameFactionsClear')}
            onClick={clearFactionFilters}
          >
            <FilterX />
          </Button>
        )}
      </div>
      <FilterCheck
        id={`${uid}-environment`}
        label={t('locations.gameFactionsShowEnvironment')}
        checked={showEnvironment}
        onChange={() => setShowEnvironment((value) => !value)}
      />
      {rows.length === 0 && !showNoFaction ? (
        <p className="m-0 text-[13px] text-ochre">{t('locations.gameFactionsNoMatch')}</p>
      ) : (
        <div className="grid">
          {rows.map(({ faction, name, selected }, index) => {
            const count = getGameFactionLocationCount(faction.stringId);
            return (
              <FilterCheck
                key={faction.stringId}
                id={`${uid}-faction-${index}`}
                label={name}
                checked={selected}
                color={faction.color}
                count={{ value: count, label: t('locations.countUnit', { count }) }}
                onChange={() => toggleFactionFilter(faction.stringId)}
              />
            );
          })}
          {showNoFaction && (
            <FilterCheck
              id={`${uid}-faction-none`}
              label={noFactionLabel}
              checked={factionIds.has(NO_FACTION_FILTER_ID)}
              count={{
                value: NO_FACTION_COUNT,
                label: t('locations.countUnit', { count: NO_FACTION_COUNT }),
              }}
              onChange={() => toggleFactionFilter(NO_FACTION_FILTER_ID)}
            />
          )}
        </div>
      )}
    </fieldset>
  );
}

function PersonalFilters() {
  const statuses = useGameLocationsStore((s) => s.statuses);
  const tags = useGameLocationsStore((s) => s.tags);
  const dimmedMode = useGameLocationsStore((s) => s.dimmedMode);
  const toggleStatusFilter = useGameLocationsStore((s) => s.toggleStatusFilter);
  const toggleTagFilter = useGameLocationsStore((s) => s.toggleTagFilter);
  const setDimmedMode = useGameLocationsStore((s) => s.setDimmedMode);
  const customStatuses = useAnnotationsStore((s) => s.customStatuses);
  const customFilters = useSharedCustomFilters((s) => s.filters);
  const statusColors = useSettingsStore((s) => s.statusColors);
  const tagColors = useSettingsStore((s) => s.tagColors);
  const { t } = useI18n();
  const uid = useId();
  const allStatuses = [...NAMED_BUILTIN_STATUSES, ...customStatuses];
  return (
    <div className="grid gap-2 pt-1">
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className="mb-0.5 text-[13px] font-medium text-ochre">
          {t('locations.statusFilter')}
        </legend>
        {allStatuses.map((status) => (
          <FilterCheck
            key={status}
            id={`${uid}-status-${status}`}
            label={statusLabel(status, t)}
            checked={statuses.has(status)}
            color={Object.hasOwn(statusColors, status) ? statusColors[status] : undefined}
            onChange={() => toggleStatusFilter(status)}
          />
        ))}
      </fieldset>
      {customFilters.length > 0 && (
        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className="mb-0.5 text-[13px] font-medium text-ochre">
            {t('locations.customFilters')}
          </legend>
          {customFilters.map((filter) => (
            <FilterCheck
              key={filter}
              id={`${uid}-tag-${filter}`}
              label={filter}
              checked={tags.has(filter)}
              color={Object.hasOwn(tagColors, filter) ? tagColors[filter] : undefined}
              onChange={() => toggleTagFilter(filter)}
            />
          ))}
        </fieldset>
      )}
      <div className="grid">
        <FilterCheck
          id={`${uid}-dimmed-include`}
          label={t('locations.dimmedFilter')}
          checked={dimmedMode !== 'hide'}
          disabled={dimmedMode === 'only'}
          onChange={() => setDimmedMode(dimmedMode === 'hide' ? 'all' : 'hide')}
        />
        <FilterCheck
          id={`${uid}-dimmed-only`}
          label={t('locations.onlyDimmed')}
          checked={dimmedMode === 'only'}
          onChange={() => setDimmedMode(dimmedMode === 'only' ? 'all' : 'only')}
        />
      </div>
    </div>
  );
}

const LocationRow = memo(function LocationRow({
  location,
  name,
  faction,
  selected,
  tabbable,
  onFocusRow,
}: {
  location: LoadedGameLocation;
  name: string;
  faction: string | null;
  selected: boolean;
  tabbable: boolean;
  onFocusRow(id: string): void;
}) {
  useRenderCount('LocationRow');
  const { t } = useI18n();
  const annotation = useAnnotationsStore((s) =>
    Object.hasOwn(s.annotations, location.id) ? s.annotations[location.id] : undefined,
  );
  const statusColors = useSettingsStore((s) => s.statusColors);
  const tagColors = useSettingsStore((s) => s.tagColors);
  const routeIndex = useRouteSelectionStore((s) =>
    indexOfTarget(s.points, { kind: 'location', id: location.id }),
  );
  const tint = personalTint(annotation, statusColors, tagColors);
  const categoryLabel = t(`locations.category.${location.category}` as MessageKey);
  return (
    <li className={cn(annotation?.dimmed && 'opacity-60')}>
      <button
        type="button"
        data-location-row={location.id}
        aria-current={selected ? 'true' : undefined}
        tabIndex={tabbable ? 0 : -1}
        onFocus={() => onFocusRow(location.id)}
        onClick={(event) => {
          const route = useRouteSelectionStore.getState();
          if (event.ctrlKey || event.metaKey || route.modeActive) {
            route.togglePoint({ kind: 'location', id: location.id });
            return;
          }
          openAndCenterLocation(location.id);
        }}
        className="flex w-full items-center gap-2.5 rounded-[2px] border-l-2 border-transparent px-2 py-0.5 text-left outline-none hover:bg-ink focus-visible:ring-2 focus-visible:ring-ring aria-[current=true]:border-rust aria-[current=true]:bg-ink"
      >
        <LocationIcon
          category={location.category}
          sourceType={location.sourceType}
          size={16}
          className="shrink-0 text-ochre"
          colorOverride={annotation?.iconColor}
        />
        <span className="grid min-w-0 flex-1">
          <span className="truncate text-sm leading-tight text-sand">{name}</span>
          <span className="text-[13px] leading-tight break-words text-ochre">
            {categoryLabel} · {faction ?? t('locations.noFaction')}
          </span>
        </span>
        {tint && (
          <span
            aria-hidden="true"
            className="size-2.5 shrink-0 rounded-full border border-rule-strong"
            style={{ backgroundColor: tint }}
          />
        )}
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

export function LocationsPanel({ active = true }: { active?: boolean }) {
  const query = useGameLocationsStore((s) => s.query);
  const hiddenCategories = useGameLocationsStore((s) => s.hiddenCategories);
  const factionIds = useGameLocationsStore((s) => s.factionIds);
  const statuses = useGameLocationsStore((s) => s.statuses);
  const tags = useGameLocationsStore((s) => s.tags);
  const dimmedMode = useGameLocationsStore((s) => s.dimmedMode);
  const annotations = useAnnotationsStore((s) => s.annotations);
  const selectedId = useGameLocationsStore((s) => s.selectedId);
  const setQuery = useGameLocationsStore((s) => s.setQuery);
  const resetFilters = useGameLocationsStore((s) => s.resetFilters);
  const nomenclature = useSettingsStore((s) => s.nomenclature);
  const { locale, t } = useI18n();

  const [open, setOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const resetMounted = useOpenedOnce(resetOpen);
  const trackedCount = Object.keys(annotations).length;
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const panelId = useId();

  const naming = useMemo(() => ({ mode: nomenclature, locale }), [nomenclature, locale]);
  const sortedLocations = useMemo(() => sortLocations(GAME_LOCATIONS, naming), [naming]);
  const filters = useMemo(
    () => ({ query, hiddenCategories, factionIds, statuses, tags, dimmedMode }),
    [query, hiddenCategories, factionIds, statuses, tags, dimmedMode],
  );
  const results = useMemo(
    () =>
      filterLocations(sortedLocations, filters, naming, (id) =>
        Object.hasOwn(annotations, id) ? annotations[id] : undefined,
      ),
    [sortedLocations, filters, naming, annotations],
  );

  const activeFilterCount = hiddenCategories.size + factionIds.size + statuses.size + tags.size;
  const tabbableId = [focusedId, selectedId].find((id) => results.some((l) => l.id === id));
  const onFocusRow = useCallback((id: string) => setFocusedId(id), []);

  useEffect(() => {
    if (selectedId === null || !active) return;
    const row = [
      ...(listRef.current?.querySelectorAll<HTMLElement>('[data-location-row]') ?? []),
    ].find((element) => element.dataset.locationRow === selectedId);
    row?.scrollIntoView?.({ block: 'nearest' });
  }, [selectedId, active]);

  const onSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isImeComposing(event)) return;
    if (event.key !== 'Escape' || query === '') return;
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
          placeholder={t('locations.searchPlaceholder')}
          aria-label={t('locations.searchAria')}
          autoComplete="off"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onSearchKeyDown}
          className="pr-8 [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none"
        />
        {query !== '' && (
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
          {activeFilterCount > 0
            ? t('locations.filtersActive', { count: activeFilterCount })
            : t('locations.filtersBtn')}
          <ChevronDown aria-hidden="true" className={cn(!open && '-rotate-90')} />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={!hasActiveLocationFilters(filters)}
          className="shrink-0 px-2"
          onClick={resetFilters}
        >
          <FilterX />
          {t('locations.showAll')}
        </Button>
      </div>
      <div
        id={panelId}
        hidden={!open}
        data-slot="locations-categories-body"
        className="scrollbar-themed max-h-[clamp(8rem,35vh,18rem)] shrink-0 overflow-y-auto overscroll-contain pr-1"
      >
        <div className="px-2 pb-1">
          {open && (
            <>
              <CategoryFilters />
              <GameFactionFilters />
              <PersonalFilters />
            </>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-1">
        <p role="status" className="min-w-0 text-[13px] text-ochre">
          {t('locations.countOfTotal', { count: results.length, total: TOTAL })}
        </p>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={t('locations.bulkResetBtn')}
          title={t('locations.bulkResetBtn')}
          disabled={trackedCount === 0}
          className="shrink-0"
          onClick={() => setResetOpen(true)}
        >
          <RotateCcw />
        </Button>
      </div>
      {resetMounted && (
        <Suspense fallback={null}>
          <ResetLocationsTrackingDialog open={resetOpen} onOpenChange={setResetOpen} />
        </Suspense>
      )}
      {results.length === 0 ? (
        <p>{t('locations.empty')}</p>
      ) : (
        <ScrollArea className="min-h-0 flex-1">
          <ul
            ref={listRef}
            aria-label={t('locations.listAria')}
            className="m-0 grid list-none gap-px p-0.5 pr-1"
            onKeyDown={onListKeyDown}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setFocusedId(null);
            }}
          >
            {results.map((location, index) => (
              <LocationRow
                key={location.id}
                location={location}
                name={displayLocationName(location, naming)}
                faction={displayFactionName(location, naming)}
                selected={location.id === selectedId}
                tabbable={tabbableId === undefined ? index === 0 : location.id === tabbableId}
                onFocusRow={onFocusRow}
              />
            ))}
          </ul>
        </ScrollArea>
      )}
    </div>
  );
}
