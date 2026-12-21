import { Pencil, Trash2, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { SHEET_FRAME_CLASS } from '@/components/sheetFrame';
import { Button } from '@/components/ui/button';
import { multiplayerById } from '@/features/multiplayer/model/multiplayer';
import { useMultiplayerStore } from '@/features/multiplayer/state/multiplayerStore';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import { useI18n } from '@/i18n';
import { markerById, type UserMarker } from '../model/marker';
import { useMarkersStore } from '../state/markersStore';
import { DeleteMarkerDialog } from './DeleteMarkerDialog';
import { HiddenByFiltersNote } from './HiddenByFiltersNote';
import {
  closeFocusTarget,
  focusMapIfLost,
  focusSheetTitle,
  requestFocusReturn,
  runPendingFocusReturn,
} from './focusReturn';
import { ColorDot, ColorSwatch } from './ColorSwatch';
import { MarkerForm } from './MarkerForm';
import { categoryLabel, colorKey, iconKey, shapeKey, statusLabel } from './markerLabels';
import { ShapeGlyph } from './ShapeGlyph';

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-[13px] text-ochre">{label}</dt>
      <dd className="m-0 min-w-0 text-sm break-words text-sand">{children}</dd>
    </>
  );
}

function MarkerView({ marker, confirmDelete }: { marker: UserMarker; confirmDelete: boolean }) {
  const startEdit = useMarkersStore((s) => s.startEdit);
  const closeSheet = useMarkersStore((s) => s.closeSheet);
  const requestDelete = useMarkersStore((s) => s.requestDelete);
  const cancelDelete = useMarkersStore((s) => s.cancelDelete);
  const deleteMarker = useMarkersStore((s) => s.deleteMarker);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);
  const statusColors = useSettingsStore((s) => s.statusColors);
  const tagColors = useSettingsStore((s) => s.tagColors);
  const players = useMultiplayerStore((s) => s.players);
  const factions = useMultiplayerStore((s) => s.factions);
  const ownerPlayers = (marker.ownerPlayerIds ?? []).flatMap(
    (id) => multiplayerById(players, id) ?? [],
  );
  const ownerFactions = (marker.factionIds ?? []).flatMap(
    (id) => multiplayerById(factions, id) ?? [],
  );
  const { t, formatDateTime } = useI18n();
  const statusColor = Object.hasOwn(statusColors, marker.status)
    ? statusColors[marker.status]
    : undefined;

  const colorText = (color: string) => {
    const key = colorKey(color);
    return key ? t(key) : color;
  };

  return (
    <aside
      data-slot="marker-sheet"
      aria-label={t('markers.sheetAria')}
      className={SHEET_FRAME_CLASS}
    >
      <header className="flex items-start justify-between gap-2 border-b border-rule px-4 py-3">
        <h2
          tabIndex={-1}
          data-marker-sheet-title
          className="min-w-0 text-base font-semibold break-words text-sand focus:outline-2 focus:outline-offset-2 focus:outline-sand"
        >
          {marker.name}
        </h2>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t('app.close')}
          onClick={() => {
            requestFocusReturn(closeFocusTarget(marker.id));
            closeSheet();
          }}
        >
          <X />
        </Button>
      </header>
      <HiddenByFiltersNote id={marker.id} />

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <dl className="m-0 grid grid-cols-[7.5rem_minmax(0,1fr)] gap-x-3 gap-y-2.5">
          <Row label={t('markers.field.category')}>{categoryLabel(marker.category, t)}</Row>
          <Row label={t('markers.field.status')}>
            {marker.status === 'none' ? (
              <span className="text-ochre">{statusLabel(marker.status, t)}</span>
            ) : (
              <span className="inline-flex items-center gap-2">
                {statusColor !== undefined && <ColorDot color={statusColor} />}
                {statusLabel(marker.status, t)}
              </span>
            )}
          </Row>
          {ownerPlayers.length > 0 && (
            <Row label={t('markers.field.ownerPlayer')}>
              {ownerPlayers.map((player) => player.name).join(', ')}
            </Row>
          )}
          {ownerFactions.length > 0 && (
            <Row label={t('markers.field.ownerFaction')}>
              <ul className="m-0 grid list-none gap-1 p-0">
                {ownerFactions.map((faction) => (
                  <li key={faction.id} className="inline-flex items-center gap-2">
                    <ColorDot color={faction.color} />
                    {faction.name}
                  </li>
                ))}
              </ul>
            </Row>
          )}
          <Row label={t('markers.field.shape')}>
            <span className="inline-flex items-center gap-2">
              <ShapeGlyph
                shape={marker.shape}
                color={marker.color}
                size={18}
                icon={marker.icon}
                iconColor={marker.iconColor}
              />
              {t(shapeKey(marker.shape))}
            </span>
          </Row>
          <Row label={t('markers.field.color')}>
            <span className="inline-flex items-center gap-2">
              <ColorSwatch color={marker.color} />
              {colorText(marker.color)}
            </span>
          </Row>
          {marker.icon !== 'none' && (
            <>
              <Row label={t('markers.field.icon')}>{t(iconKey(marker.icon))}</Row>
              <Row label={t('markers.field.iconColor')}>
                <span className="inline-flex items-center gap-2">
                  <ColorSwatch color={marker.iconColor} />
                  {colorText(marker.iconColor)}
                </span>
              </Row>
            </>
          )}
          <Row label={t('markers.field.size')}>{marker.size} px</Row>
          {marker.tags.length > 0 && (
            <Row label={t('markers.field.tags')}>
              <ul className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0">
                {marker.tags.map((tag) => (
                  <li key={tag} className="inline-flex items-center gap-1.5">
                    {Object.hasOwn(tagColors, tag) && <ColorDot color={tagColors[tag]!} />}
                    {tag}
                  </li>
                ))}
              </ul>
            </Row>
          )}
        </dl>

        <section className="mt-4 border-t border-rule pt-3">
          <h3 className="text-[13px] font-medium text-ochre">{t('markers.field.description')}</h3>
          {marker.description === '' ? (
            <p className="mt-1.5 text-sm text-ochre">{t('markers.field.noDescription')}</p>
          ) : (
            <p className="mt-1.5 text-sm break-words whitespace-pre-wrap text-sand">
              {marker.description}
            </p>
          )}
        </section>

        <dl className="m-0 mt-4 grid grid-cols-[7.5rem_minmax(0,1fr)] gap-x-3 gap-y-2.5 border-t border-rule pt-3">
          <Row label={t('markers.field.createdAt')}>{formatDateTime(marker.createdAt)}</Row>
          <Row label={t('markers.field.updatedAt')}>{formatDateTime(marker.updatedAt)}</Row>
        </dl>
      </div>

      <footer className="flex justify-end gap-2 border-t border-rule px-4 py-3">
        <Button ref={deleteButtonRef} data-marker-delete variant="outline" onClick={requestDelete}>
          <Trash2 />
          {t('app.deleteEllipsis')}
        </Button>
        <Button onClick={() => startEdit(marker.id)}>
          <Pencil />
          {t('app.edit')}
        </Button>
      </footer>

      <DeleteMarkerDialog
        name={marker.name}
        open={confirmDelete}
        returnFocusRef={deleteButtonRef}
        onCancel={cancelDelete}
        onConfirm={() => {
          requestFocusReturn('map');
          deleteMarker(marker.id);
        }}
      />
    </aside>
  );
}

export function MarkerSheet() {
  const kind = useMarkersStore((s) => s.sheet.kind);
  const viewed = useMarkersStore((s) => {
    const { sheet, markers } = s;
    return sheet.kind === 'view' ? markerById(markers, sheet.id) : undefined;
  });
  const confirmDelete = useMarkersStore((s) => s.sheet.kind === 'view' && !!s.sheet.confirmDelete);
  const target = useMarkersStore((s) =>
    s.sheet.kind === 'view' || s.sheet.kind === 'edit' ? s.sheet.id : null,
  );

  const handled = useRef<string | null>(null);
  useEffect(() => {
    const key = `${kind}:${target}`;
    const previous = handled.current;
    if (previous === key) return;
    handled.current = key;
    if (runPendingFocusReturn()) return;
    if (kind === 'view') focusSheetTitle();
    else if (kind === 'closed' && previous !== null && !previous.startsWith('closed')) {
      focusMapIfLost();
    }
  }, [kind, target]);

  if (kind === 'view' && viewed)
    return <MarkerView marker={viewed} confirmDelete={confirmDelete} />;
  if (kind === 'create' || kind === 'edit') return <MarkerForm key={`${kind}:${target}`} />;
  return null;
}
