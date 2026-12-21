import { Plus, X } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useI18n } from '@/i18n';
import { focusProgrammatically } from '@/lib/programmaticFocus';
import { normalizeText } from '@/lib/normalizeText';
import { isImeComposing } from '@/lib/shortcuts/guards';
import { MAX_FACTIONS } from '../model/multiplayer';
import { useMultiplayerStore } from '../state/multiplayerStore';
import { locateAndHighlightFaction, NEW_ENTITY_ID, openFaction } from './locateHelper';

export function FactionsPanel() {
  const factions = useMultiplayerStore((s) => s.factions);
  const players = useMultiplayerStore((s) => s.players);
  const selectedId = useMultiplayerStore((s) => s.selectedFactionId);
  const highlighted = useMultiplayerStore((s) => s.mapHighlight.kind !== 'none');
  const clearHighlight = useMultiplayerStore((s) => s.clearHighlight);
  const { locale, t } = useI18n();
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  const collator = useMemo(() => new Intl.Collator(locale, { numeric: true }), [locale]);
  const memberCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const player of Object.values(players)) {
      if (player.factionId !== null) {
        counts.set(player.factionId, (counts.get(player.factionId) ?? 0) + 1);
      }
    }
    return counts;
  }, [players]);

  const rows = useMemo(() => {
    const normalizedQuery = normalizeText(query);
    return Object.values(factions)
      .filter(
        (faction) =>
          normalizedQuery === '' || normalizeText(faction.name).includes(normalizedQuery),
      )
      .sort((a, b) => collator.compare(a.name, b.name));
  }, [factions, collator, query]);

  const total = Object.keys(factions).length;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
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
        <Button
          variant="outline"
          size="sm"
          disabled={total >= MAX_FACTIONS}
          onClick={() => openFaction(NEW_ENTITY_ID)}
        >
          <Plus />
          {t('factions.addBtn')}
        </Button>
        {highlighted && (
          <Button variant="ghost" size="sm" onClick={clearHighlight}>
            {t('factions.clearHighlight')}
          </Button>
        )}
      </div>

      <p className="shrink-0 text-[13px] text-ochre">{t('factions.doubleClickHint')}</p>
      <p role="status" className="shrink-0 text-[13px] text-ochre">
        {t('factions.countUnit', { count: rows.length })}
      </p>

      {rows.length === 0 ? (
        <p>{total === 0 ? t('factions.empty') : t('factions.noMatch')}</p>
      ) : (
        <ScrollArea className="min-h-0 flex-1">
          <ul className="m-0 grid list-none gap-px p-0.5 pr-1">
            {rows.map((faction) => (
              <li key={faction.id}>
                <button
                  type="button"
                  data-faction-row={faction.id}
                  aria-current={faction.id === selectedId ? 'true' : undefined}
                  onClick={() => openFaction(faction.id)}
                  onDoubleClick={() => {
                    if (useMultiplayerStore.getState().selectedFactionId === faction.id) {
                      locateAndHighlightFaction(faction.id);
                    }
                  }}
                  className="flex w-full items-center gap-2.5 rounded-[2px] border-l-2 border-transparent px-2 py-1 text-left outline-none hover:bg-ink focus-visible:ring-2 focus-visible:ring-ring aria-[current=true]:border-rust aria-[current=true]:bg-ink"
                >
                  <span
                    aria-hidden="true"
                    className="size-2.5 shrink-0 rounded-full border border-rule-strong"
                    style={{ backgroundColor: faction.color }}
                  />
                  <span className="grid min-w-0 flex-1">
                    <span className="truncate text-sm leading-tight text-sand">{faction.name}</span>
                    <span className="text-[13px] leading-tight text-ochre">
                      {t('players.countUnit', { count: memberCounts.get(faction.id) ?? 0 })}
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
