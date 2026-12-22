import { Plus, X } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useMarkersStore } from '@/features/markers/state/markersStore';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import { useI18n } from '@/i18n';
import { focusProgrammatically } from '@/lib/programmaticFocus';
import { normalizeText } from '@/lib/normalizeText';
import { isImeComposing } from '@/lib/shortcuts/guards';
import { MAX_PLAYERS, multiplayerById } from '../model/multiplayer';
import { DEFAULT_HIGHLIGHT_COLOR, useMultiplayerStore } from '../state/multiplayerStore';
import { locatePlayer, NEW_ENTITY_ID, openPlayer, refLabel } from './locateHelper';
import { findRace } from './raceLabels';

const ALL_VALUE = '__all__';

export function PlayersPanel() {
  const players = useMultiplayerStore((s) => s.players);
  const factions = useMultiplayerStore((s) => s.factions);
  const customRaces = useMultiplayerStore((s) => s.customRaces);
  const selectedId = useMultiplayerStore((s) => s.selectedPlayerId);
  const highlighted = useMultiplayerStore((s) => s.mapHighlight.kind !== 'none');
  const clearHighlight = useMultiplayerStore((s) => s.clearHighlight);
  const markers = useMarkersStore((s) => s.markers);
  const nomenclature = useSettingsStore((s) => s.nomenclature);
  const { locale, t } = useI18n();
  const [query, setQuery] = useState('');
  const [factionFilter, setFactionFilter] = useState(ALL_VALUE);
  const searchRef = useRef<HTMLInputElement>(null);

  const naming = useMemo(() => ({ mode: nomenclature, locale }), [nomenclature, locale]);
  const collator = useMemo(() => new Intl.Collator(locale, { numeric: true }), [locale]);
  const sortedFactions = useMemo(
    () => Object.values(factions).sort((a, b) => collator.compare(a.name, b.name)),
    [factions, collator],
  );
  const activeFilter =
    factionFilter === ALL_VALUE || Object.hasOwn(factions, factionFilter)
      ? factionFilter
      : ALL_VALUE;

  const rows = useMemo(() => {
    const normalizedQuery = normalizeText(query);
    return Object.values(players)
      .map((player) => {
        const faction =
          player.factionId === null ? undefined : multiplayerById(factions, player.factionId);
        const labels = player.locationRefs.flatMap((ref) => refLabel(ref, naming, markers) ?? []);
        const race = player.raceId === null ? null : findRace(player.raceId, customRaces, naming);
        return {
          player,
          faction,
          race: race?.name ?? null,
          labels,
          location: labels.length === 1 ? (labels[0] ?? null) : null,
        };
      })
      .filter(({ player, faction, race, labels }) => {
        if (activeFilter !== ALL_VALUE && player.factionId !== activeFilter) return false;
        if (normalizedQuery === '') return true;
        return normalizeText(
          `${player.name} ${faction?.name ?? ''} ${race ?? ''} ${labels.join(' ')}`,
        ).includes(normalizedQuery);
      })
      .sort((a, b) => collator.compare(a.player.name, b.player.name));
  }, [players, factions, customRaces, markers, naming, collator, query, activeFilter]);

  const total = Object.keys(players).length;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
      <div className="relative shrink-0">
        <Input
          ref={searchRef}
          data-registry-search=""
          type="search"
          placeholder={t('players.searchPlaceholder')}
          aria-label={t('players.searchAria')}
          autoComplete="off"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (isImeComposing(event) || event.key !== 'Escape' || query === '') return;
            event.preventDefault();
            setQuery('');
          }}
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

      <Select value={activeFilter} onValueChange={setFactionFilter}>
        <SelectTrigger aria-label={t('players.filterFaction')} className="min-w-0 shrink-0">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_VALUE}>{t('players.allFactions')}</SelectItem>
          {sortedFactions.map((faction) => (
            <SelectItem key={faction.id} value={faction.id}>
              {faction.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <div className="flex shrink-0 flex-wrap items-center gap-1">
        <Button
          variant="outline"
          size="sm"
          disabled={total >= MAX_PLAYERS}
          onClick={() => openPlayer(NEW_ENTITY_ID)}
        >
          <Plus />
          {t('players.addBtn')}
        </Button>
        {highlighted && (
          <Button variant="ghost" size="sm" onClick={clearHighlight}>
            {t('factions.clearHighlight')}
          </Button>
        )}
      </div>

      <p className="shrink-0 text-[13px] text-ochre">{t('players.doubleClickHint')}</p>
      <p role="status" className="shrink-0 text-[13px] text-ochre">
        {t('players.countUnit', { count: rows.length })}
      </p>

      {rows.length === 0 ? (
        <p>{total === 0 ? t('players.empty') : t('players.noMatch')}</p>
      ) : (
        <ScrollArea className="min-h-0 flex-1">
          <ul className="m-0 grid list-none gap-px p-0.5 pr-1">
            {rows.map(({ player, faction, race, labels, location }) => (
              <li key={player.id}>
                <button
                  type="button"
                  data-player-row={player.id}
                  aria-current={player.id === selectedId ? 'true' : undefined}
                  onClick={() => openPlayer(player.id)}
                  onDoubleClick={() => {
                    if (useMultiplayerStore.getState().selectedPlayerId === player.id) {
                      locatePlayer(player);
                    }
                  }}
                  className="flex w-full items-center gap-2.5 rounded-[2px] border-l-2 border-transparent px-2 py-1 text-left outline-none hover:bg-ink focus-visible:ring-2 focus-visible:ring-ring aria-[current=true]:border-rust aria-[current=true]:bg-ink"
                >
                  <span
                    aria-hidden="true"
                    className="size-2.5 shrink-0 rounded-full border border-rule-strong"
                    style={{ backgroundColor: faction?.color ?? DEFAULT_HIGHLIGHT_COLOR }}
                  />
                  <span className="grid min-w-0 flex-1">
                    <span className="truncate text-sm leading-tight text-sand">{player.name}</span>
                    <span className="text-[13px] leading-tight break-words text-ochre">
                      {faction?.name ?? t('players.field.noFaction')}
                      {race !== null && ` (${race})`} ·{' '}
                      {labels.length >= 2
                        ? t('players.locationsCount', { count: labels.length })
                        : (location ?? t('players.field.noLocation'))}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </ScrollArea>
      )}
    </div>
  );
}
