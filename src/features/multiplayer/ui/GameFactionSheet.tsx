import { Filter, Highlighter, Landmark, X } from 'lucide-react';
import { useId, useMemo, type KeyboardEvent, type ReactNode } from 'react';
import { SHEET_FRAME_CLASS } from '@/components/sheetFrame';
import { Button } from '@/components/ui/button';
import {
  displayGameFactionName,
  getGameFaction,
  getGameLocationsByFaction,
  toGameFactionKey,
  type GameFaction,
} from '@/data/game/gameFactions';
import { getGameLocation } from '@/data/game/loadLocations';
import { displayLocationName } from '@/features/game-locations/model/filterLocations';
import { useGameLocationsStore } from '@/features/game-locations/state/gameLocationsStore';
import { openAndCenterLocation } from '@/features/game-locations/ui/openAndCenterLocation';
import { focusIfPresent, focusMap } from '@/features/markers/ui/focusReturn';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import { useI18n, type MessageKey } from '@/i18n';
import { requestLocationsTab } from '@/lib/registryTab';
import { isImeComposing } from '@/lib/shortcuts/guards';
import { useMultiplayerStore } from '../state/multiplayerStore';
import { DiplomacyEditor } from './DiplomacyEditor';
import { locateAndHighlightGameFaction } from './locateHelper';
import { RaceCompositionBar } from './RaceCompositionBar';
import { findRace, gameFactionSlices } from './raceLabels';

function restoreFocusAfterClose(id: string | null): void {
  const row =
    id === null
      ? undefined
      : [...document.querySelectorAll('[data-game-faction-row]')].find(
          (element) => element.getAttribute('data-game-faction-row') === id,
        );
  if (focusIfPresent(row)) return;
  const search = [...document.querySelectorAll('[data-registry-search]')].find(
    (element) => element.getClientRects().length > 0,
  );
  if (focusIfPresent(search)) return;
  focusMap();
  if (document.activeElement === document.body) {
    focusIfPresent(document.getElementById('map-main'));
  }
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="border-t border-rule pt-3">
      <h3 id={titleId} className="m-0 mb-2 text-[13px] font-medium text-ochre">
        {title}
      </h3>
      {children}
    </section>
  );
}

function GameFactionView({ faction }: { faction: GameFaction }) {
  const highlightedHere = useMultiplayerStore(
    (s) =>
      s.mapHighlight.kind === 'gameFaction' &&
      s.mapHighlight.gameFactionStringId === faction.stringId,
  );
  const customRaces = useMultiplayerStore((s) => s.customRaces);
  const nomenclature = useSettingsStore((s) => s.nomenclature);
  const { locale, t } = useI18n();

  const naming = useMemo(() => ({ mode: nomenclature, locale }), [nomenclature, locale]);
  const collator = useMemo(() => new Intl.Collator(locale, { numeric: true }), [locale]);
  const name = displayGameFactionName(faction, nomenclature, locale);
  const slices = useMemo(() => gameFactionSlices(faction, naming), [faction, naming]);
  const hostileRaces = faction.hostileRaceIds.flatMap(
    (raceId) => findRace(raceId, customRaces, naming) ?? [],
  );
  const territories = useMemo(
    () =>
      getGameLocationsByFaction(faction.stringId)
        .flatMap((id) => {
          const location = getGameLocation(id);
          return location ? [{ id, label: displayLocationName(location, naming) }] : [];
        })
        .sort((a, b) => collator.compare(a.label, b.label)),
    [faction.stringId, naming, collator],
  );

  const close = () => {
    useMultiplayerStore.getState().selectGameFaction(null);
    restoreFocusAfterClose(faction.stringId);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (isImeComposing(event)) return;
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (!(event.target instanceof Node)) return;
    if (!event.currentTarget.contains(event.target)) return;
    event.preventDefault();
    close();
  };

  const toggleHighlight = () => {
    if (highlightedHere) useMultiplayerStore.getState().clearHighlight();
    else locateAndHighlightGameFaction(faction.stringId);
  };

  const filterInLocations = () => {
    useGameLocationsStore.getState().setFactionFilter([faction.stringId]);
    requestLocationsTab();
  };

  const refreshHighlight = () => {
    const { mapHighlight } = useMultiplayerStore.getState();
    if (
      mapHighlight.kind === 'gameFaction' &&
      mapHighlight.gameFactionStringId === faction.stringId
    ) {
      locateAndHighlightGameFaction(faction.stringId, { center: false });
    }
  };

  return (
    <aside
      data-slot="game-faction-sheet"
      aria-label={t('gameFactions.sheetAria')}
      className={SHEET_FRAME_CLASS}
      onKeyDown={onKeyDown}
    >
      <div className="themed-panel-band shrink-0" aria-hidden="true" />
      <header className="flex items-start justify-between gap-2 border-b border-rule px-4 py-3">
        <div className="grid min-w-0 gap-1">
          <h2 className="m-0 flex min-w-0 items-center gap-2 text-base font-semibold break-words text-sand">
            <span
              aria-hidden="true"
              className="size-3 shrink-0 rounded-full border border-rule-strong"
              style={{ backgroundColor: faction.color }}
            />
            <span className="min-w-0">{name}</span>
          </h2>
          <span className="justify-self-start rounded-[2px] border border-rule px-1.5 text-[12px] leading-5 text-ochre">
            {t(`gameFactions.tier.${faction.tier}` as MessageKey)}
          </span>
          {name !== faction.name && (
            <span className="text-[13px] text-ochre">
              {t('locations.originalName')} : {faction.name}
            </span>
          )}
        </div>
        <Button variant="ghost" size="icon-sm" aria-label={t('app.close')} onClick={close}>
          <X />
        </Button>
      </header>

      <div className="scrollbar-themed grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-4 py-4">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-pressed={highlightedHere}
            disabled={territories.length === 0 && !highlightedHere}
            onClick={toggleHighlight}
          >
            <Highlighter />
            {highlightedHere ? t('factions.clearHighlight') : t('factions.highlightBtn')}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={territories.length === 0}
            onClick={filterInLocations}
          >
            <Filter />
            {t('gameFactions.filterInLocations')}
          </Button>
        </div>

        <Section title={t('composition.title')}>
          <RaceCompositionBar
            slices={slices}
            source={faction.compositionSource}
            emptyMessage={t('composition.noData')}
          />
        </Section>

        <Section title={t('races.hostileTitle')}>
          {hostileRaces.length === 0 ? (
            <p className="m-0 text-sm text-ochre">{t('races.hostileNone')}</p>
          ) : (
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {hostileRaces.map((race) => (
                <li
                  key={race.id}
                  className="inline-flex min-h-6 items-center gap-1.5 rounded-[2px] border border-rule-strong bg-ink-surface px-2 text-[13px] text-sand"
                >
                  <span
                    aria-hidden="true"
                    className="size-2.5 shrink-0 rounded-full border border-rule-strong"
                    style={{ backgroundColor: race.color }}
                  />
                  {race.name}
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title={t('diplomacy.title')}>
          <DiplomacyEditor
            fromFactionId={toGameFactionKey(faction.stringId)}
            onChanged={refreshHighlight}
          />
        </Section>

        <Section title={t('gameFactions.territories', { count: territories.length })}>
          {territories.length === 0 ? (
            <p className="m-0 text-sm text-ochre">{t('gameFactions.noTerritories')}</p>
          ) : (
            <ul className="m-0 grid list-none gap-px p-0">
              {territories.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => openAndCenterLocation(item.id)}
                    className="flex w-full items-center gap-2 rounded-[2px] px-1.5 py-1 text-left text-sm text-sand outline-none hover:bg-ink focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Landmark aria-hidden="true" className="size-3.5 shrink-0 text-ochre" />
                    <span className="min-w-0 break-words">{item.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </aside>
  );
}

export function GameFactionSheet() {
  const selectedId = useMultiplayerStore((s) => s.selectedGameFactionId);
  const faction = selectedId === null ? undefined : getGameFaction(selectedId);
  return faction ? <GameFactionView key={faction.stringId} faction={faction} /> : null;
}
