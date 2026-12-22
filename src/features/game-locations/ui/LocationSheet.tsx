import { EyeOff, Plus, RotateCcw, X } from 'lucide-react';
import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { SHEET_FRAME_CLASS } from '@/components/sheetFrame';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { EntityPicker } from '@/components/ui/EntityPicker';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { getGameFaction } from '@/data/game/gameFactions';
import { getGameLocation, type LoadedGameLocation } from '@/data/game/loadLocations';
import { getBuiltinRace, resolveBuiltinRaceName } from '@/data/game/races';
import { gameSourceLabel } from '@/data/game/sources';
import { useMultiplayerStore } from '@/features/multiplayer/state/multiplayerStore';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import { ColorField } from '@/features/settings/ui/ColorField';
import {
  cleanStatusName,
  MAX_ANNOTATION_TAG_LENGTH,
  MAX_STATUS_NAME_LENGTH,
} from '@/features/user-annotations/model/annotations';
import { useAnnotationsStore } from '@/features/user-annotations/state/annotationsStore';
import { useI18n, type MessageKey } from '@/i18n';
import { useSharedCustomFilters } from '@/lib/customFiltersBridge';
import type { EntityOption } from '@/lib/entityFilter';
import { MAX_REF_IDS } from '@/lib/legacyRefs';
import { normalizeText } from '@/lib/normalizeText';
import { isImeComposing } from '@/lib/shortcuts/guards';
import { cn } from '@/lib/utils';
import { displayFactionName, displayLocationName } from '../model/filterLocations';
import { hiddenSelectionId, useGameLocationsStore } from '../state/gameLocationsStore';
import { closeLocationAndRestoreFocus, focusLocationSheetTitle } from './focusLocation';
import { LocationIcon } from './LocationIcon';
import { NAMED_BUILTIN_STATUSES, statusLabel } from './statusLabel';

const NO_IDS: readonly string[] = [];

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-[13px] text-ochre">{label}</dt>
      <dd className="m-0 min-w-0 text-sm break-words text-sand">{children}</dd>
    </>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="mt-4 border-t border-rule pt-3">
      <h3 id={titleId} className="text-[13px] font-medium text-ochre">
        {title}
      </h3>
      <dl className="m-0 mt-2 grid grid-cols-[96px_minmax(0,1fr)] gap-x-3 gap-y-2.5">{children}</dl>
    </section>
  );
}

function Verification({ location }: { location: LoadedGameLocation }) {
  const { t } = useI18n();
  const { verification } = location;
  return (
    <section className="mt-4 border-t border-rule pt-3">
      {verification.status === 'verified' ? (
        <h3 className="text-[13px] font-medium text-sand">{t('locations.verified')}</h3>
      ) : (
        <h3 className="text-[13px] font-medium text-ochre">{t('locations.unverified')}</h3>
      )}
    </section>
  );
}

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

function ColorDot({ color }: { color: string | undefined }) {
  if (color === undefined || !HEX_COLOR.test(color)) return null;
  return (
    <span
      aria-hidden="true"
      className="border-rule-strong size-2.5 shrink-0 rounded-full border"
      style={{ backgroundColor: color }}
    />
  );
}

function InlineAdd({
  value,
  placeholder,
  addLabel,
  onChange,
  onSubmit,
}: {
  value: string;
  placeholder: string;
  addLabel: string;
  onChange(value: string): void;
  onSubmit(): void;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <Input
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        autoComplete="off"
        maxLength={MAX_STATUS_NAME_LENGTH}
        className="h-8 flex-1 text-sm"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || isImeComposing(event)) return;
          event.preventDefault();
          onSubmit();
        }}
      />
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        aria-label={addLabel}
        disabled={value.trim() === ''}
        onClick={onSubmit}
      >
        <Plus />
      </Button>
    </div>
  );
}

function PersonalTracking({ locationId }: { locationId: string }) {
  const annotation = useAnnotationsStore((s) =>
    Object.hasOwn(s.annotations, locationId) ? s.annotations[locationId] : undefined,
  );
  const customStatuses = useAnnotationsStore((s) => s.customStatuses);
  const addCustomStatus = useAnnotationsStore((s) => s.addCustomStatus);
  const setLocationStatus = useAnnotationsStore((s) => s.setLocationStatus);
  const toggleLocationTag = useAnnotationsStore((s) => s.toggleLocationTag);
  const setLocationDimmed = useAnnotationsStore((s) => s.setLocationDimmed);
  const setLocationShowLabel = useAnnotationsStore((s) => s.setLocationShowLabel);
  const setLocationLabelColor = useAnnotationsStore((s) => s.setLocationLabelColor);
  const setLocationIconColor = useAnnotationsStore((s) => s.setLocationIconColor);
  const cityLabelColor = useSettingsStore((s) => s.cityLabelColor);
  const clearLocationAnnotation = useAnnotationsStore((s) => s.clearLocationAnnotation);
  const sharedFilters = useSharedCustomFilters((s) => s.filters);
  const addFilter = useSharedCustomFilters((s) => s.addFilter);
  const statusColors = useSettingsStore((s) => s.statusColors);
  const tagColors = useSettingsStore((s) => s.tagColors);
  const toggleLocationOwner = useAnnotationsStore((s) => s.toggleLocationOwner);
  const toggleLocationFaction = useAnnotationsStore((s) => s.toggleLocationFaction);
  const players = useMultiplayerStore((s) => s.players);
  const factions = useMultiplayerStore((s) => s.factions);
  const { locale, t } = useI18n();
  const uid = useId();
  const playerOptions = useMemo<EntityOption[]>(
    () => Object.values(players).map((player) => ({ id: player.id, label: player.name })),
    [players],
  );
  const factionOptions = useMemo<EntityOption[]>(
    () =>
      Object.values(factions).map((faction) => ({
        id: faction.id,
        label: faction.name,
        color: faction.color,
      })),
    [factions],
  );
  const ownerPlayerIds = annotation?.ownerPlayerIds ?? NO_IDS;
  const factionIds = annotation?.factionIds ?? NO_IDS;
  const [newStatus, setNewStatus] = useState('');
  const [newFilter, setNewFilter] = useState('');

  const isTown = getGameLocation(locationId)?.category === 'town';
  const status = annotation?.status ?? 'none';
  const activeTags = annotation?.tags ?? [];
  const statusOptions = [...NAMED_BUILTIN_STATUSES, ...customStatuses];
  if (status !== 'none' && !statusOptions.includes(status)) statusOptions.push(status);
  const tagOptions = [...new Set([...sharedFilters, ...activeTags])];

  const submitStatus = () => {
    const clean = cleanStatusName(newStatus);
    if (clean === null) return;
    const existing = customStatuses.find((known) => normalizeText(known) === normalizeText(clean));
    if (existing !== undefined) setLocationStatus(locationId, existing);
    else if (addCustomStatus(clean)) setLocationStatus(locationId, clean);
    else return;
    setNewStatus('');
  };

  const submitFilter = () => {
    const clean = newFilter.trim();
    if (clean === '' || clean.length > MAX_ANNOTATION_TAG_LENGTH) return;
    if (!sharedFilters.includes(clean)) addFilter(clean);
    if (!activeTags.includes(clean)) toggleLocationTag(locationId, clean);
    setNewFilter('');
  };

  return (
    <section aria-labelledby={`${uid}-title`} className="mt-4 border-t border-rule pt-3">
      <h3 id={`${uid}-title`} className="text-[13px] font-medium text-ochre">
        {t('locations.personalSection')}
      </h3>

      <div className="mt-2 grid gap-1.5">
        <Label htmlFor={`${uid}-status`} className="text-[13px] font-normal text-ochre">
          {t('locations.personalStatus')}
        </Label>
        <Select value={status} onValueChange={(value) => setLocationStatus(locationId, value)}>
          <SelectTrigger id={`${uid}-status`} className="h-8 w-full text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">{t('markers.status.none')}</SelectItem>
            {statusOptions.map((option) => (
              <SelectItem key={option} value={option}>
                <span className="inline-flex items-center gap-2">
                  <ColorDot
                    color={Object.hasOwn(statusColors, option) ? statusColors[option] : undefined}
                  />
                  {statusLabel(option, t)}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <InlineAdd
          value={newStatus}
          placeholder={t('markers.customStatusPlaceholder')}
          addLabel={t('markers.customStatusAdd')}
          onChange={setNewStatus}
          onSubmit={submitStatus}
        />
      </div>

      <div className="mt-3 grid gap-1.5">
        <Label
          id={`${uid}-owner-player`}
          htmlFor={`${uid}-owner-player-input`}
          className="text-[13px] font-normal text-ochre"
        >
          {t('locations.ownerPlayer')}
        </Label>
        <EntityPicker
          id={`${uid}-owner-player-input`}
          ariaLabelledBy={`${uid}-owner-player`}
          maxSelected={MAX_REF_IDS}
          options={playerOptions}
          selectedIds={ownerPlayerIds}
          locale={locale}
          placeholder={t('ownerPicker.addPlayer')}
          emptyRegistryText={t('locations.ownerNone')}
          noResultsText={t('ownerPicker.noPlayerMatch')}
          allSelectedText={t('ownerPicker.allPlayersSelected')}
          clearLabel={t('ownerPicker.clearSearch')}
          removeAriaLabel={(name) => t('ownerPicker.remove', { name })}
          listboxLabel={t('ownerPicker.playersListAria')}
          onAdd={(id) => {
            if (!ownerPlayerIds.includes(id)) toggleLocationOwner(locationId, id);
          }}
          onRemove={(id) => {
            if (ownerPlayerIds.includes(id)) toggleLocationOwner(locationId, id);
          }}
        />
      </div>

      <div className="mt-3 grid gap-1.5">
        <Label
          id={`${uid}-owner-faction`}
          htmlFor={`${uid}-owner-faction-input`}
          className="text-[13px] font-normal text-ochre"
        >
          {t('locations.ownerFaction')}
        </Label>
        <EntityPicker
          id={`${uid}-owner-faction-input`}
          ariaLabelledBy={`${uid}-owner-faction`}
          maxSelected={MAX_REF_IDS}
          options={factionOptions}
          selectedIds={factionIds}
          locale={locale}
          placeholder={t('ownerPicker.addFaction')}
          emptyRegistryText={t('locations.ownerNone')}
          noResultsText={t('ownerPicker.noFactionMatch')}
          allSelectedText={t('ownerPicker.allFactionsSelected')}
          clearLabel={t('ownerPicker.clearSearch')}
          removeAriaLabel={(name) => t('ownerPicker.remove', { name })}
          listboxLabel={t('ownerPicker.factionsListAria')}
          onAdd={(id) => {
            if (!factionIds.includes(id)) toggleLocationFaction(locationId, id);
          }}
          onRemove={(id) => {
            if (factionIds.includes(id)) toggleLocationFaction(locationId, id);
          }}
        />
      </div>
      <div className="mt-3 grid gap-1.5">
        <span className="text-[13px] text-ochre">{t('locations.personalTags')}</span>
        {tagOptions.length === 0 ? (
          <p className="m-0 text-[13px] text-ochre">{t('markers.customFilterEmpty')}</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {tagOptions.map((tag) => {
              const pressed = activeTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={pressed}
                  onClick={() => toggleLocationTag(locationId, tag)}
                  className={cn(
                    'inline-flex min-h-6 items-center gap-1.5 rounded-[2px] border px-2 text-[13px] text-sand outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    pressed
                      ? 'border-rust bg-ink'
                      : 'border-rule-strong bg-ink-surface hover:bg-ink',
                  )}
                >
                  <ColorDot color={Object.hasOwn(tagColors, tag) ? tagColors[tag] : undefined} />
                  {tag}
                </button>
              );
            })}
          </div>
        )}
        <InlineAdd
          value={newFilter}
          placeholder={t('markers.customFilterPlaceholder')}
          addLabel={t('markers.customFilterAdd')}
          onChange={setNewFilter}
          onSubmit={submitFilter}
        />
      </div>

      <div className="mt-3 flex items-center gap-2">
        <Checkbox
          id={`${uid}-dim`}
          checked={annotation?.dimmed ?? false}
          onCheckedChange={(checked) => setLocationDimmed(locationId, checked === true)}
        />
        <Label htmlFor={`${uid}-dim`} className="cursor-pointer text-sm font-normal text-sand">
          {t('locations.dimToggle')}
        </Label>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <Checkbox
          id={`${uid}-show-label`}
          checked={annotation?.showLabel ?? isTown}
          onCheckedChange={(checked) =>
            setLocationShowLabel(
              locationId,
              (checked === true) === isTown ? undefined : checked === true,
            )
          }
        />
        <Label
          htmlFor={`${uid}-show-label`}
          className="cursor-pointer text-sm font-normal text-sand"
        >
          {t('locations.showLabel')}
        </Label>
      </div>

      <div className="mt-3">
        <ColorField
          id={`${uid}-label-color`}
          label={t('locations.labelColor')}
          value={annotation?.labelColor ?? cityLabelColor}
          resetLabel={`${t('app.reset')} - ${t('locations.labelColor')}`}
          resetDisabled={annotation?.labelColor === undefined}
          onChange={(color) => setLocationLabelColor(locationId, color)}
          onReset={() => setLocationLabelColor(locationId, undefined)}
        />
      </div>

      <div className="mt-3">
        <ColorField
          id={`${uid}-icon-color`}
          label={t('locations.iconColor')}
          value={annotation?.iconColor ?? cityLabelColor}
          unset={annotation?.iconColor === undefined}
          resetLabel={`${t('app.reset')} - ${t('locations.iconColor')}`}
          resetDisabled={annotation?.iconColor === undefined}
          onChange={(color) => setLocationIconColor(locationId, color)}
          onReset={() => setLocationIconColor(locationId, undefined)}
        />
      </div>

      {annotation && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-2 px-2 text-ochre"
          onClick={() => clearLocationAnnotation(locationId)}
        >
          <RotateCcw />
          {t('locations.resetPersonal')}
        </Button>
      )}
    </section>
  );
}

function HiddenByFiltersNote() {
  const showSelection = useGameLocationsStore((s) => s.showSelection);
  const { t } = useI18n();
  return (
    <div className="flex items-center justify-between gap-2 border-b border-rule px-4 py-2 text-[13px] text-ochre">
      <p className="m-0 flex min-w-0 items-center gap-1.5">
        <EyeOff aria-hidden="true" className="size-3.5 shrink-0" />
        {t('locations.hiddenByFilters')}
      </p>
      <Button
        variant="ghost"
        size="sm"
        className="shrink-0"
        onClick={() => {
          showSelection();
          focusLocationSheetTitle();
        }}
      >
        {t('app.show')}
      </Button>
    </div>
  );
}

function LocationView({ location }: { location: LoadedGameLocation }) {
  const annotation = useAnnotationsStore((s) =>
    Object.hasOwn(s.annotations, location.id) ? s.annotations[location.id] : undefined,
  );
  const hidden = useGameLocationsStore((s) => hiddenSelectionId(s) === location.id);
  const nomenclature = useSettingsStore((s) => s.nomenclature);
  const players = useMultiplayerStore((s) => s.players);
  const factions = useMultiplayerStore((s) => s.factions);
  const { locale, t } = useI18n();

  const playersHere = Object.values(players).filter((player) =>
    player.locationRefs.some((ref) => ref.kind === 'location' && ref.id === location.id),
  );
  const naming = { mode: nomenclature, locale };
  const name = displayLocationName(location, naming);
  const faction = displayFactionName(location, naming);
  const gameFaction = location.faction?.stringId
    ? getGameFaction(location.faction.stringId)
    : undefined;
  const hostileRaces = (gameFaction?.hostileRaceIds ?? []).flatMap((raceId) => {
    const race = getBuiltinRace(raceId);
    return race
      ? [
          {
            id: race.id,
            color: race.color,
            name: resolveBuiltinRaceName(race.id, nomenclature, locale),
          },
        ]
      : [];
  });
  const categoryLabel = t(`locations.category.${location.category}` as MessageKey);
  const typeLabel = t(`locations.type.${location.sourceType}` as MessageKey);

  useEffect(() => {
    focusLocationSheetTitle();
  }, [location.id]);

  return (
    <aside
      data-slot="location-sheet"
      aria-label={t('locations.sheetAria')}
      className={SHEET_FRAME_CLASS}
      onKeyDown={(event) => {
        if (
          isImeComposing(event) ||
          event.key !== 'Escape' ||
          event.defaultPrevented ||
          event.ctrlKey ||
          event.metaKey ||
          event.altKey ||
          event.shiftKey ||
          !event.currentTarget.contains(event.target as Node)
        ) {
          return;
        }
        event.preventDefault();
        closeLocationAndRestoreFocus(location.id);
      }}
    >
      <div className="themed-panel-band shrink-0" aria-hidden="true" />
      <header className="flex items-start justify-between gap-2 border-b border-rule px-4 py-3">
        <h2
          tabIndex={-1}
          data-location-sheet-title
          className="min-w-0 text-base font-semibold break-words text-sand outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sand"
        >
          {name}
        </h2>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t('app.close')}
          onClick={() => closeLocationAndRestoreFocus(location.id)}
        >
          <X />
        </Button>
      </header>
      {hidden && <HiddenByFiltersNote />}

      <div className="scrollbar-themed min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <dl className="m-0 grid grid-cols-[96px_minmax(0,1fr)] gap-x-3 gap-y-2.5">
          <Row label={t('locations.category')}>
            <span className="inline-flex items-center gap-2">
              <LocationIcon
                category={location.category}
                sourceType={location.sourceType}
                size={16}
                colorOverride={annotation?.iconColor}
              />
              {categoryLabel}
            </span>
          </Row>
          <Row label={t('locations.faction')}>
            {gameFaction && faction ? (
              <button
                type="button"
                title={t('locations.openGameFaction', { name: faction })}
                onClick={() =>
                  useMultiplayerStore.getState().selectGameFaction(gameFaction.stringId)
                }
                className="inline-flex max-w-full items-center gap-1.5 rounded-[2px] text-left text-sm text-sand underline decoration-rule-strong underline-offset-2 outline-none hover:decoration-rust focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ColorDot color={gameFaction.color} />
                <span className="min-w-0 break-words">{faction}</span>
              </button>
            ) : (
              (faction ?? t('locations.noFaction'))
            )}
          </Row>
          {hostileRaces.length > 0 && (
            <Row label={t('races.hostileTo')}>
              <ul className="m-0 flex list-none flex-wrap gap-1 p-0">
                {hostileRaces.map((race) => (
                  <li
                    key={race.id}
                    className="inline-flex min-h-6 items-center gap-1.5 rounded-[2px] border border-rule-strong bg-ink-surface px-1.5 text-[13px] text-sand"
                  >
                    <ColorDot color={race.color} />
                    {race.name}
                  </li>
                ))}
              </ul>
            </Row>
          )}
          {playersHere.length > 0 && (
            <Row label={t('locations.playersHere')}>
              <ul className="m-0 grid list-none gap-1 p-0">
                {playersHere.map((player) => (
                  <li key={player.id} className="inline-flex items-center gap-2">
                    <ColorDot
                      color={
                        player.factionId !== null && Object.hasOwn(factions, player.factionId)
                          ? factions[player.factionId]?.color
                          : undefined
                      }
                    />
                    {player.name}
                  </li>
                ))}
              </ul>
            </Row>
          )}
          <Row label={t('locations.gameType')}>{typeLabel}</Row>
          {name !== location.sourceName && (
            <Row label={t('locations.originalName')}>{location.sourceName}</Row>
          )}
        </dl>

        <Group title={t('locations.origin')}>
          <Row label={t('locations.source')}>{gameSourceLabel(location.source)}</Row>
        </Group>

        <PersonalTracking locationId={location.id} />

        <Verification location={location} />
      </div>
    </aside>
  );
}

export function LocationSheet() {
  const selectedId = useGameLocationsStore((s) => s.selectedId);
  const location = selectedId === null ? undefined : getGameLocation(selectedId);
  return location ? <LocationView location={location} /> : null;
}
