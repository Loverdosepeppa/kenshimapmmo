import { useEffect, useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { LocationsPanel } from '@/features/game-locations/ui/LocationsPanel';
import { useMarkersStore } from '@/features/markers/state/markersStore';
import { MarkersPanel } from '@/features/markers/ui/MarkersPanel';
import { useI18n } from '@/i18n';
import {
  onMarkersTabRequested,
  readRegistryTab,
  requestMarkersTab,
  writeRegistryTab,
  type RegistryTab,
} from '@/lib/registryTab';

const PANEL_CLASS = 'flex min-h-0 flex-1 flex-col px-4 py-3 text-sm text-sand';

export function RegistryPanel() {
  const markerCount = useMarkersStore((s) => Object.keys(s.markers).length);
  const [tab, setTab] = useState<RegistryTab>(readRegistryTab);
  const { t } = useI18n();

  useEffect(() => onMarkersTabRequested(() => setTab('markers')), []);

  useEffect(
    () =>
      useMarkersStore.subscribe((state, previous) => {
        if (previous.sheet.kind === 'create' && state.sheet.kind === 'view') requestMarkersTab();
      }),
    [],
  );

  const onTabChange = (value: string) => {
    const next: RegistryTab = value === 'markers' ? 'markers' : 'locations';
    setTab(next);
    writeRegistryTab(next);
  };

  return (
    <aside
      aria-label={t('app.registry.aria')}
      className="themed-panel flex min-h-0 flex-col overflow-hidden border-r border-rule"
    >
      <div className="themed-panel-band shrink-0" aria-hidden="true" />
      <header className="shrink-0 border-b border-rule px-4 py-3">
        <h1 className="text-[15px] font-semibold text-sand">{t('app.title')}</h1>
      </header>
      <Tabs value={tab} onValueChange={onTabChange}>
        <TabsList aria-label={t('app.registry.sections')}>
          <TabsTrigger value="locations">{t('app.tabs.locations')}</TabsTrigger>
          <TabsTrigger value="markers">
            {t('app.tabs.markers')}
            <span className="tabular-nums">
              <span aria-hidden="true">{markerCount}</span>
              <span className="sr-only">{t('markers.countUnit', { count: markerCount })}</span>
            </span>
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
      </Tabs>
    </aside>
  );
}
