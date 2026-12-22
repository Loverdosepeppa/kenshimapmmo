import { useEffect, useState, type ReactNode } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { LocationsPanel } from '@/features/game-locations/ui/LocationsPanel';
import { useMarkersStore } from '@/features/markers/state/markersStore';
import { MarkersPanel } from '@/features/markers/ui/MarkersPanel';
import { useMultiplayerStore } from '@/features/multiplayer/state/multiplayerStore';
import { FactionsPanel } from '@/features/multiplayer/ui/FactionsPanel';
import { PlayersPanel } from '@/features/multiplayer/ui/PlayersPanel';
import { useI18n } from '@/i18n';
import {
  onLocationsTabRequested,
  onMarkersTabRequested,
  readRegistryTab,
  requestMarkersTab,
  writeRegistryTab,
  type RegistryTab,
} from '@/lib/registryTab';
import { cn } from '@/lib/utils';

const PANEL_CLASS = 'flex min-h-0 flex-1 flex-col px-4 py-3 text-sm text-sand';
const TRIGGER_CLASS =
  'mb-0 min-w-0 flex-none bg-ink-raised px-2 py-2 text-xs data-[state=active]:bg-ink';
const REGISTRY_TABS: readonly RegistryTab[] = ['locations', 'markers', 'players', 'factions'];

function TabLabel({ label, count, unit }: { label: string; count?: number; unit?: string }) {
  return (
    <>
      <span className="min-w-0 truncate">{label}</span>
      {count !== undefined && (
        <span className="shrink-0 tabular-nums">
          <span aria-hidden="true">({count})</span>
          {unit !== undefined && <span className="sr-only">{unit}</span>}
        </span>
      )}
    </>
  );
}

function TabPanel({
  value,
  tab,
  children,
}: {
  value: RegistryTab;
  tab: RegistryTab;
  children: ReactNode;
}) {
  return (
    <TabsContent value={value} hidden={tab !== value} tabIndex={-1} className={PANEL_CLASS}>
      {children}
    </TabsContent>
  );
}

export function RegistryPanel({ className }: { className?: string }) {
  const markerCount = useMarkersStore((s) => Object.keys(s.markers).length);
  const playerCount = useMultiplayerStore((s) => Object.keys(s.players).length);
  const factionCount = useMultiplayerStore((s) => Object.keys(s.factions).length);
  const [tab, setTab] = useState<RegistryTab>(readRegistryTab);
  const { t } = useI18n();

  useEffect(() => onMarkersTabRequested(() => setTab('markers')), []);
  useEffect(() => onLocationsTabRequested(() => setTab('locations')), []);

  useEffect(
    () =>
      useMarkersStore.subscribe((state, previous) => {
        if (previous.sheet.kind === 'create' && state.sheet.kind === 'view') requestMarkersTab();
      }),
    [],
  );

  const onTabChange = (value: string) => {
    const next = REGISTRY_TABS.find((candidate) => candidate === value) ?? 'locations';
    setTab(next);
    writeRegistryTab(next);
  };

  return (
    <aside
      aria-label={t('app.registry.aria')}
      className={cn(
        'themed-panel flex min-h-0 flex-col overflow-hidden border-r border-rule',
        className,
      )}
    >
      <div className="themed-panel-band shrink-0" aria-hidden="true" />
      <header className="shrink-0 border-b border-rule px-4 py-3">
        <h1 className="text-[15px] font-semibold text-sand">{t('app.title')}</h1>
      </header>
      <Tabs value={tab} onValueChange={onTabChange}>
        <TabsList
          aria-label={t('app.registry.sections')}
          className="grid grid-cols-2 gap-px bg-rule p-px"
        >
          <TabsTrigger value="locations" className={TRIGGER_CLASS}>
            <TabLabel label={t('app.tabs.locations')} />
          </TabsTrigger>
          <TabsTrigger value="markers" className={TRIGGER_CLASS}>
            <TabLabel
              label={t('app.tabs.markers')}
              count={markerCount}
              unit={t('markers.countUnit', { count: markerCount })}
            />
          </TabsTrigger>
          <TabsTrigger value="players" className={TRIGGER_CLASS}>
            <TabLabel
              label={t('app.tabs.players')}
              count={playerCount}
              unit={t('players.countUnit', { count: playerCount })}
            />
          </TabsTrigger>
          <TabsTrigger value="factions" className={TRIGGER_CLASS}>
            <TabLabel
              label={t('app.tabs.factions')}
              count={factionCount}
              unit={t('factions.countUnit', { count: factionCount })}
            />
          </TabsTrigger>
        </TabsList>
        <TabsContent
          value="locations"
          forceMount
          hidden={tab !== 'locations'}
          tabIndex={-1}
          className={PANEL_CLASS}
        >
          <LocationsPanel active={tab === 'locations'} />
        </TabsContent>
        <TabsContent
          value="markers"
          forceMount
          hidden={tab !== 'markers'}
          tabIndex={-1}
          className={PANEL_CLASS}
        >
          <MarkersPanel active={tab === 'markers'} />
        </TabsContent>
        <TabPanel value="players" tab={tab}>
          <PlayersPanel />
        </TabPanel>
        <TabPanel value="factions" tab={tab}>
          <FactionsPanel />
        </TabPanel>
      </Tabs>
    </aside>
  );
}
