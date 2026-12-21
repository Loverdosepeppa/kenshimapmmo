import { EyeOff, X } from 'lucide-react';
import { useEffect, useId, type ReactNode } from 'react';
import { SHEET_FRAME_CLASS } from '@/components/sheetFrame';
import { Button } from '@/components/ui/button';
import { getGameLocation, type LoadedGameLocation } from '@/data/game/loadLocations';
import { gameSourceLabel } from '@/data/game/sources';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import { useI18n, type MessageKey } from '@/i18n';
import { displayFactionName, displayLocationName } from '../model/filterLocations';
import { hiddenSelectionId, useGameLocationsStore } from '../state/gameLocationsStore';
import { closeLocationAndRestoreFocus, focusLocationSheetTitle } from './focusLocation';
import { LocationIcon } from './LocationIcon';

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
  const hidden = useGameLocationsStore((s) => hiddenSelectionId(s) === location.id);
  const nomenclature = useSettingsStore((s) => s.nomenclature);
  const { locale, t } = useI18n();

  const naming = { mode: nomenclature, locale };
  const name = displayLocationName(location, naming);
  const faction = displayFactionName(location, naming);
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
    >
      <div className="themed-panel-band shrink-0" aria-hidden="true" />
      <header className="flex items-start justify-between gap-2 border-b border-rule px-4 py-3">
        <h2
          tabIndex={-1}
          data-location-sheet-title
          className="min-w-0 text-base font-semibold break-words text-sand focus:outline-2 focus:outline-offset-2 focus:outline-sand"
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
              />
              {categoryLabel}
            </span>
          </Row>
          <Row label={t('locations.faction')}>{faction ?? t('locations.noFaction')}</Row>
          <Row label={t('locations.gameType')}>{typeLabel}</Row>
          {name !== location.sourceName && (
            <Row label={t('locations.originalName')}>{location.sourceName}</Row>
          )}
        </dl>

        <Group title={t('locations.origin')}>
          <Row label={t('locations.source')}>{gameSourceLabel(location.source)}</Row>
        </Group>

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
