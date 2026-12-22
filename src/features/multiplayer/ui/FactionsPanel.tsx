import { ChevronDown, Plus, X } from 'lucide-react';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  displayGameFactionName,
  GAME_FACTIONS,
  getGameFactionLocationCount,
  type GameFaction,
  type GameFactionTier,
} from '@/data/game/gameFactions';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import { useI18n, type MessageKey } from '@/i18n';
import { onRadioGroupKeyDown } from '@/lib/keyboardGroup';
import { focusProgrammatically } from '@/lib/programmaticFocus';
import { normalizeText } from '@/lib/normalizeText';
import { isImeComposing } from '@/lib/shortcuts/guards';
import { cn } from '@/lib/utils';
import { MAX_FACTIONS, type ServerFaction } from '../model/multiplayer';
import { useMultiplayerStore } from '../state/multiplayerStore';
import {
  locateAndHighlightFaction,
  locateAndHighlightGameFaction,
  NEW_ENTITY_ID,
  openFaction,
  openGameFaction,
} from './locateHelper';

type FactionsView = 'server' | 'game' | 'all';

const VIEWS: readonly FactionsView[] = ['server', 'game', 'all'];

const ROW_CLASS =
  'flex w-full items-center gap-2.5 rounded-[2px] border-l-2 border-transparent px-2 py-1 text-left outline-none hover:bg-ink focus-visible:ring-2 focus-visible:ring-ring aria-[current=true]:border-rust aria-[current=true]:bg-ink';

function Dot({ color }: { color: string }) {
  return (
    <span
      aria-hidden="true"
      className="size-2.5 shrink-0 rounded-full border border-rule-strong"
      style={{ backgroundColor: color }}
    />
  );
}

function GroupHeading({ children }: { children: ReactNode }) {
  return (
    <h3 className="m-0 px-2 pt-2 pb-0.5 text-[12px] font-medium tracking-wide text-ochre uppercase">
      {children}
    </h3>
  );
}

function ServerFactionRow({
  faction,
  members,
  selected,
}: {
  faction: ServerFaction;
  members: number;
  selected: boolean;
}) {
  const { t } = useI18n();
  return (
    <li>
      <button
        type="button"
        data-faction-row={faction.id}
        aria-current={selected ? 'true' : undefined}
        onClick={() => openFaction(faction.id)}
        onDoubleClick={() => {
          if (useMultiplayerStore.getState().selectedFactionId === faction.id) {
            locateAndHighlightFaction(faction.id);
          }
        }}
        className={ROW_CLASS}
      >
        <Dot color={faction.color} />
        <span className="grid min-w-0 flex-1">
          <span className="truncate text-sm leading-tight text-sand">{faction.name}</span>
          <span className="text-[13px] leading-tight text-ochre">
            {t('players.countUnit', { count: members })}
          </span>
        </span>
      </button>
    </li>
  );
}

function GameFactionRow({
  faction,
  name,
  selected,
}: {
  faction: GameFaction;
  name: string;
  selected: boolean;
}) {
  const { t } = useI18n();
  return (
    <li>
      <button
        type="button"
        data-game-faction-row={faction.stringId}
        aria-current={selected ? 'true' : undefined}
        onClick={() => openGameFaction(faction.stringId)}
        onDoubleClick={() => {
          if (useMultiplayerStore.getState().selectedGameFactionId === faction.stringId) {
            locateAndHighlightGameFaction(faction.stringId);
          }
        }}
        className={ROW_CLASS}
      >
        <Dot color={faction.color} />
        <span className="grid min-w-0 flex-1">
          <span className="truncate text-sm leading-tight text-sand">{name}</span>
          <span className="text-[13px] leading-tight text-ochre">
            {t('locations.countUnit', { count: getGameFactionLocationCount(faction.stringId) })}
          </span>
        </span>
      </button>
    </li>
  );
}

export function FactionsPanel() {
  const factions = useMultiplayerStore((s) => s.factions);
  const players = useMultiplayerStore((s) => s.players);
  const selectedId = useMultiplayerStore((s) => s.selectedFactionId);
  const selectedGameId = useMultiplayerStore((s) => s.selectedGameFactionId);
  const highlighted = useMultiplayerStore((s) => s.mapHighlight.kind !== 'none');
  const clearHighlight = useMultiplayerStore((s) => s.clearHighlight);
  const nomenclature = useSettingsStore((s) => s.nomenclature);
  const { locale, t } = useI18n();
  const [query, setQuery] = useState('');
  const [view, setView] = useState<FactionsView>('server');
  const [environmentOpen, setEnvironmentOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const collator = useMemo(() => new Intl.Collator(locale, { numeric: true }), [locale]);
  const normalizedQuery = normalizeText(query);
  const memberCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const player of Object.values(players)) {
      if (player.factionId !== null) {
        counts.set(player.factionId, (counts.get(player.factionId) ?? 0) + 1);
      }
    }
    return counts;
  }, [players]);

  const serverRows = useMemo(
    () =>
      Object.values(factions)
        .filter(
          (faction) =>
            normalizedQuery === '' || normalizeText(faction.name).includes(normalizedQuery),
        )
        .sort((a, b) => collator.compare(a.name, b.name)),
    [factions, collator, normalizedQuery],
  );

  const gameRows = useMemo(() => {
    const byTier: Record<GameFactionTier, { faction: GameFaction; name: string }[]> = {
      major: [],
      minor: [],
      environment: [],
    };
    for (const faction of GAME_FACTIONS) {
      const name = displayGameFactionName(faction, nomenclature, locale);
      if (
        normalizedQuery !== '' &&
        !normalizeText(name).includes(normalizedQuery) &&
        !normalizeText(faction.name).includes(normalizedQuery)
      ) {
        continue;
      }
      byTier[faction.tier].push({ faction, name });
    }
    for (const rows of Object.values(byTier)) rows.sort((a, b) => collator.compare(a.name, b.name));
    return byTier;
  }, [nomenclature, locale, collator, normalizedQuery]);

  const showServer = view !== 'game';
  const showGame = view !== 'server';
  const serverTotal = Object.keys(factions).length;
  const gameCount = gameRows.major.length + gameRows.minor.length + gameRows.environment.length;
  const shownCount = (showServer ? serverRows.length : 0) + (showGame ? gameCount : 0);
  const environmentExpanded = environmentOpen || normalizedQuery !== '';

  const gameGroup = (tier: Exclude<GameFactionTier, 'environment'>, title: MessageKey) =>
    gameRows[tier].length > 0 && (
      <section>
        <GroupHeading>{t(title)}</GroupHeading>
        <ul className="m-0 grid list-none gap-px p-0">
          {gameRows[tier].map(({ faction, name }) => (
            <GameFactionRow
              key={faction.stringId}
              faction={faction}
              name={name}
              selected={faction.stringId === selectedGameId}
            />
          ))}
        </ul>
      </section>
    );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
      <div
        role="radiogroup"
        aria-label={t('factions.view.aria')}
        onKeyDown={onRadioGroupKeyDown}
        className="grid shrink-0 grid-cols-3 gap-px rounded-lg border border-rule bg-rule p-px"
      >
        {VIEWS.map((option) => {
          const active = view === option;
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={active}
              tabIndex={active ? 0 : -1}
              onClick={() => setView(option)}
              className={cn(
                'min-w-0 truncate rounded-[6px] px-2 py-1 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring',
                active
                  ? 'bg-ink font-medium text-sand'
                  : 'bg-ink-raised text-ochre hover:text-sand',
              )}
            >
              {t(`factions.view.${option}` as MessageKey)}
            </button>
          );
        })}
      </div>

      <div className="relative shrink-0">
        <Input
          ref={searchRef}
          data-registry-search=""
          type="search"
          placeholder={t('factions.searchPlaceholder')}
          aria-label={t('factions.searchAria')}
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

      <div className="flex shrink-0 flex-wrap items-center gap-1">
        {showServer && (
          <Button
            variant="outline"
            size="sm"
            disabled={serverTotal >= MAX_FACTIONS}
            onClick={() => openFaction(NEW_ENTITY_ID)}
          >
            <Plus />
            {t('factions.addBtn')}
          </Button>
        )}
        {highlighted && (
          <Button variant="ghost" size="sm" onClick={clearHighlight}>
            {t('factions.clearHighlight')}
          </Button>
        )}
      </div>

      <p className="shrink-0 text-[13px] text-ochre">
        {view === 'game' ? t('factions.doubleClickHintGame') : t('factions.doubleClickHint')}
      </p>
      <p role="status" className="shrink-0 text-[13px] text-ochre">
        {t('factions.countUnit', { count: shownCount })}
      </p>

      {shownCount === 0 ? (
        <p>
          {view === 'server' && serverTotal === 0 ? t('factions.empty') : t('factions.noMatch')}
        </p>
      ) : (
        <ScrollArea className="min-h-0 flex-1">
          <div className="grid gap-1 p-0.5 pr-1">
            {showServer && (
              <section>
                {view === 'all' && <GroupHeading>{t('factions.groupServer')}</GroupHeading>}
                {serverRows.length === 0 ? (
                  view === 'all' && (
                    <p className="m-0 px-2 text-[13px] text-ochre">
                      {serverTotal === 0 ? t('factions.empty') : t('factions.noMatch')}
                    </p>
                  )
                ) : (
                  <ul className="m-0 grid list-none gap-px p-0">
                    {serverRows.map((faction) => (
                      <ServerFactionRow
                        key={faction.id}
                        faction={faction}
                        members={memberCounts.get(faction.id) ?? 0}
                        selected={faction.id === selectedId}
                      />
                    ))}
                  </ul>
                )}
              </section>
            )}
            {showGame && (
              <>
                {gameGroup('major', 'gameFactions.groupMajor')}
                {gameGroup('minor', 'gameFactions.groupMinor')}
                {gameRows.environment.length > 0 && (
                  <section className="mt-1 border-t border-rule pt-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-expanded={environmentExpanded}
                      disabled={normalizedQuery !== ''}
                      className="w-full justify-between px-2 text-ochre"
                      onClick={() => setEnvironmentOpen((open) => !open)}
                    >
                      {t('factions.environmentToggle', { count: gameRows.environment.length })}
                      <ChevronDown
                        aria-hidden="true"
                        className={cn(!environmentExpanded && '-rotate-90')}
                      />
                    </Button>
                    {environmentExpanded && (
                      <ul className="m-0 grid list-none gap-px p-0">
                        {gameRows.environment.map(({ faction, name }) => (
                          <GameFactionRow
                            key={faction.stringId}
                            faction={faction}
                            name={name}
                            selected={faction.stringId === selectedGameId}
                          />
                        ))}
                      </ul>
                    )}
                  </section>
                )}
              </>
            )}
          </div>
        </ScrollArea>
      )}
    </div>
  );
}
