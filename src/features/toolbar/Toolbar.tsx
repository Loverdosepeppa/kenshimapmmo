import type { LucideIcon } from 'lucide-react';
import {
  Archive,
  Download,
  CircleHelp,
  Hand,
  MapPinPlus,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Upload,
  Waypoints,
} from 'lucide-react';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type Ref } from 'react';
import { Button } from '@/components/ui/button';
import { Toggle } from '@/components/ui/toggle';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { exportCurrentMarkers } from '@/features/markers/data/exportMarkers';
import { useMarkersStore } from '@/features/markers/state/markersStore';
import { useMultiplayerStore } from '@/features/multiplayer/state/multiplayerStore';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import { useAnnotationsStore } from '@/features/user-annotations/state/annotationsStore';
import { useI18n } from '@/i18n';
import { requestMarkersTab } from '@/lib/registryTab';
import { useRouteSelectionStore } from '@/lib/routeSelectionStore';
import { focusNeighbour, indexInGroup, syncTabStops } from '@/lib/keyboardGroup';
import { formatShortcutLabel } from '@/lib/shortcuts/whitelist';
import { useOpenedOnce } from '@/lib/useOpenedOnce';

const ImportDialog = lazy(() =>
  import('@/features/markers/ui/ImportDialog').then((m) => ({ default: m.ImportDialog })),
);

// Barre d'outils WAI-ARIA : un seul arrêt de tabulation, les flèches gauche et droite parcourent
// les boutons. Début/Fin restent au raccourci global « Recentrer la carte ».
const TOOLBAR_ITEMS = 'button';

function ActionButton({
  label,
  hint,
  Icon,
  disabled = false,
  onClick,
  buttonRef,
  compactLabel = false,
}: {
  label: string;
  hint: string;
  Icon: LucideIcon;
  disabled?: boolean;
  onClick: () => void;
  buttonRef?: Ref<HTMLButtonElement>;
  compactLabel?: boolean;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          ref={buttonRef}
          variant="ghost"
          aria-disabled={disabled || undefined}
          aria-label={label}
          className="shrink-0 aria-disabled:opacity-50 aria-disabled:hover:bg-transparent"
          onClick={(event) => {
            if (disabled) {
              event.preventDefault();
              return;
            }
            onClick();
          }}
        >
          <Icon />
          <span className={compactLabel ? 'hidden xl:inline' : 'hidden lg:inline'}>{label}</span>
        </Button>
      </TooltipTrigger>
      <TooltipContent>{hint}</TooltipContent>
    </Tooltip>
  );
}

function ModeToggle({
  label,
  hint,
  Icon,
  pressed,
  onPressedChange,
  addsMarker = false,
}: {
  label: string;
  hint: string;
  Icon: LucideIcon;
  pressed: boolean;
  onPressedChange: (pressed: boolean) => void;
  addsMarker?: boolean;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Toggle
          pressed={pressed}
          onPressedChange={onPressedChange}
          aria-label={label}
          className="shrink-0"
          data-add-marker-button={addsMarker ? '' : undefined}
        >
          <Icon />
          <span className="hidden lg:inline">{label}</span>
        </Toggle>
      </TooltipTrigger>
      <TooltipContent>{hint}</TooltipContent>
    </Tooltip>
  );
}

export function Toolbar({
  registryOpen,
  onToggleRegistry,
}: {
  registryOpen: boolean;
  onToggleRegistry: () => void;
}) {
  const mode = useMarkersStore((s) => s.mode);
  const setMode = useMarkersStore((s) => s.setMode);
  const hasMarkerData = useMarkersStore(
    (s) =>
      s.customFilters.length > 0 ||
      s.customCategories.length > 0 ||
      Object.keys(s.markers).length > 0,
  );
  const hasAnnotations = useAnnotationsStore(
    (s) => s.customStatuses.length > 0 || Object.keys(s.annotations).length > 0,
  );
  const hasMultiplayer = useMultiplayerStore(
    (s) =>
      Object.keys(s.players).length > 0 ||
      Object.keys(s.factions).length > 0 ||
      Object.keys(s.customRaces).length > 0 ||
      Object.keys(s.diplomacyRelations).length > 0,
  );
  const canExport = hasMarkerData || hasAnnotations || hasMultiplayer;
  const typing = useMarkersStore((s) => s.sheet.kind === 'create' || s.sheet.kind === 'edit');
  const setSettingsOpen = useSettingsStore((s) => s.setSettingsOpen);
  const setHelpOpen = useSettingsStore((s) => s.setHelpOpen);
  const setBackupsOpen = useMultiplayerStore((s) => s.setBackupsOpen);
  const shortcuts = useSettingsStore((s) => s.shortcuts);
  const routeModeActive = useRouteSelectionStore((s) => s.modeActive);
  const toggleRouteMode = useRouteSelectionStore((s) => s.toggleMode);
  const setRouteModeActive = useRouteSelectionStore((s) => s.setModeActive);
  const { t } = useI18n();

  useEffect(() => {
    if (mode === 'add') setRouteModeActive(false);
  }, [mode, setRouteModeActive]);

  const [importOpen, setImportOpen] = useState(false);
  const importMounted = useOpenedOnce(importOpen);
  const [announcement, setAnnouncement] = useState('');
  const importRef = useRef<HTMLButtonElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const activeItem = useRef(0);

  const hintWithShortcut = (base: string, binding: string | null) => {
    if (!shortcuts.enabled || !binding) return base;
    return `${base} (${formatShortcutLabel(binding, t)})`;
  };

  useLayoutEffect(() => {
    syncTabStops(toolbarRef.current, TOOLBAR_ITEMS, activeItem.current);
  });

  return (
    <div
      ref={toolbarRef}
      role="toolbar"
      aria-label={t('toolbar.aria')}
      onFocus={(event) => {
        const index = indexInGroup(event.currentTarget, TOOLBAR_ITEMS, event.target);
        if (index === -1 || index === activeItem.current) return;
        activeItem.current = index;
        syncTabStops(event.currentTarget, TOOLBAR_ITEMS, index);
      }}
      onKeyDown={(event) => {
        focusNeighbour(event, TOOLBAR_ITEMS, 'horizontal');
      }}
      className="flex h-11 [scrollbar-width:none] items-center gap-1 overflow-x-auto border-b border-rule bg-ink-raised px-2"
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            className="shrink-0"
            aria-label={registryOpen ? t('app.registry.toggleClose') : t('app.registry.toggleOpen')}
            aria-expanded={registryOpen}
            onClick={onToggleRegistry}
          >
            {registryOpen ? <PanelLeftClose /> : <PanelLeftOpen />}
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          {hintWithShortcut(
            registryOpen ? t('app.registry.toggleClose') : t('app.registry.toggleOpen'),
            shortcuts.bindings.toggleRegistry,
          )}
        </TooltipContent>
      </Tooltip>

      <ModeToggle
        label={t('toolbar.pan')}
        hint={t('toolbar.panHint')}
        Icon={Hand}
        pressed={mode === 'pan'}
        onPressedChange={() => setMode('pan')}
      />
      <ModeToggle
        label={t('toolbar.addMarker')}
        hint={hintWithShortcut(t('toolbar.addMarkerHint'), shortcuts.bindings.toggleAddMode)}
        Icon={MapPinPlus}
        addsMarker
        pressed={mode === 'add'}
        onPressedChange={(on) => setMode(on ? 'add' : 'pan')}
      />
      <ModeToggle
        label={t('toolbar.multiSelect')}
        hint={t('toolbar.multiSelectHint')}
        Icon={Waypoints}
        pressed={routeModeActive}
        onPressedChange={() => {
          if (!routeModeActive) setMode('pan');
          toggleRouteMode();
        }}
      />
      <div className="ml-auto flex shrink-0 items-center gap-1">
        <ActionButton
          label={t('toolbar.import')}
          hint={typing ? t('toolbar.importDisabledHint') : t('toolbar.importHint')}
          Icon={Upload}
          disabled={typing}
          compactLabel
          buttonRef={importRef}
          onClick={() => {
            setAnnouncement('');
            setImportOpen(true);
          }}
        />
        <ActionButton
          label={t('toolbar.export')}
          hint={
            canExport
              ? hintWithShortcut(t('toolbar.exportHint'), shortcuts.bindings.exportMarkers)
              : t('toolbar.exportEmptyHint')
          }
          Icon={Download}
          disabled={!canExport}
          compactLabel
          onClick={() => void exportCurrentMarkers()}
        />
        <ActionButton
          label={t('toolbar.backups')}
          hint={t('toolbar.backupsHint')}
          Icon={Archive}
          compactLabel
          onClick={() => setBackupsOpen(true)}
        />
        <ActionButton
          label={t('toolbar.settings')}
          hint={hintWithShortcut(t('toolbar.settingsHint'), shortcuts.bindings.openSettings)}
          Icon={Settings}
          compactLabel
          onClick={() => setSettingsOpen(true)}
        />
        <ActionButton
          label={t('toolbar.help')}
          hint={t('toolbar.helpHint')}
          Icon={CircleHelp}
          compactLabel
          onClick={() => setHelpOpen(true)}
        />
      </div>
      {importMounted && (
        <Suspense fallback={null}>
          <ImportDialog
            open={importOpen}
            onOpenChange={setImportOpen}
            onImported={(message) => {
              setAnnouncement(message);
              requestMarkersTab();
            }}
            returnFocusRef={importRef}
          />
        </Suspense>
      )}
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </div>
  );
}
