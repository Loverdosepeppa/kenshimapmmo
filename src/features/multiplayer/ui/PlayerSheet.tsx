import { Eye, Landmark, MapPin, Trash2, X } from 'lucide-react';
import { useId, useMemo, useState, type FormEvent } from 'react';
import { SHEET_FRAME_CLASS } from '@/components/sheetFrame';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { GAME_LOCATIONS, getGameLocation } from '@/data/game/loadLocations';
import { displayLocationName } from '@/features/game-locations/model/filterLocations';
import { openAndCenterLocation } from '@/features/game-locations/ui/openAndCenterLocation';
import { useMarkersStore } from '@/features/markers/state/markersStore';
import { openAndCenterMarker } from '@/features/markers/ui/openAndCenterMarker';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import { useAnnotationsStore } from '@/features/user-annotations/state/annotationsStore';
import { useI18n } from '@/i18n';
import { showNotice } from '@/lib/transientNotice';
import {
  locationRefKey,
  MAX_NOTES_LENGTH,
  MAX_PLAYER_LOCATION_REFS,
  MAX_PLAYER_NAME_LENGTH,
  multiplayerById,
  sameLocationRefs,
  type PlayerLocationRef,
  type ServerPlayer,
} from '../model/multiplayer';
import { useMultiplayerStore } from '../state/multiplayerStore';
import {
  locatePlayer,
  locateRef,
  locateRefs,
  NEW_ENTITY_ID,
  openPlayer,
  refLabel,
  refPosition,
} from './locateHelper';

const NONE_VALUE = '__none__';

function valueToRef(value: string): PlayerLocationRef | null {
  const separator = value.indexOf(':');
  if (separator < 0) return null;
  const kind = value.slice(0, separator);
  const id = value.slice(separator + 1);
  return (kind === 'marker' || kind === 'location') && id !== '' ? { kind, id } : null;
}

function PlayerForm({ player }: { player: ServerPlayer | null }) {
  const factions = useMultiplayerStore((s) => s.factions);
  const markers = useMarkersStore((s) => s.markers);
  const annotations = useAnnotationsStore((s) => s.annotations);
  const nomenclature = useSettingsStore((s) => s.nomenclature);
  const { locale, t } = useI18n();
  const uid = useId();

  const [name, setName] = useState(player?.name ?? '');
  const [factionId, setFactionId] = useState(player?.factionId ?? NONE_VALUE);
  const [locationRefs, setLocationRefs] = useState<PlayerLocationRef[]>(player?.locationRefs ?? []);
  const [notes, setNotes] = useState(player?.notes ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const naming = useMemo(() => ({ mode: nomenclature, locale }), [nomenclature, locale]);
  const collator = useMemo(() => new Intl.Collator(locale, { numeric: true }), [locale]);
  const sortedFactions = useMemo(
    () => Object.values(factions).sort((a, b) => collator.compare(a.name, b.name)),
    [factions, collator],
  );
  const markerOptions = useMemo(
    () =>
      Object.values(markers)
        .map((marker) => ({ value: `marker:${marker.id}`, label: marker.name }))
        .sort((a, b) => collator.compare(a.label, b.label)),
    [markers, collator],
  );
  const locationOptions = useMemo(
    () =>
      GAME_LOCATIONS.map((location) => ({
        value: `location:${location.id}`,
        label: displayLocationName(location, naming),
      })).sort((a, b) => collator.compare(a.label, b.label)),
    [naming, collator],
  );

  const ownedMarkers = useMemo(
    () =>
      player === null
        ? []
        : Object.values(markers)
            .filter((marker) => marker.ownerPlayerIds?.includes(player.id))
            .sort((a, b) => collator.compare(a.name, b.name)),
    [markers, player, collator],
  );
  const ownedLocations = useMemo(() => {
    if (player === null) return [];
    return Object.values(annotations)
      .filter((annotation) => annotation.ownerPlayerIds?.includes(player.id))
      .flatMap((annotation) => {
        const location = getGameLocation(annotation.locationId);
        return location ? [{ id: location.id, label: displayLocationName(location, naming) }] : [];
      })
      .sort((a, b) => collator.compare(a.label, b.label));
  }, [annotations, player, naming, collator]);

  const refRows = useMemo(
    () =>
      locationRefs.flatMap((ref) => {
        const refName = refLabel(ref, naming, markers);
        return refName === null ? [] : [{ ref, name: refName }];
      }),
    [locationRefs, naming, markers],
  );
  const knownRefs = useMemo(() => refRows.map((row) => row.ref), [refRows]);
  const takenKeys = useMemo(() => new Set(knownRefs.map(locationRefKey)), [knownRefs]);
  const availableMarkers = markerOptions.filter((o) => !takenKeys.has(o.value));
  const availableLocations = locationOptions.filter((o) => !takenKeys.has(o.value));
  const factionValue =
    factionId === NONE_VALUE || Object.hasOwn(factions, factionId) ? factionId : NONE_VALUE;
  const nextFactionId = factionValue === NONE_VALUE ? null : factionValue;

  const addLocation = (value: string) => {
    const ref = valueToRef(value);
    if (ref) setLocationRefs([...knownRefs, ref]);
  };
  const removeLocation = (ref: PlayerLocationRef) =>
    setLocationRefs(knownRefs.filter((known) => locationRefKey(known) !== locationRefKey(ref)));

  const trimmed = name.trim();
  const dirty =
    player === null ||
    trimmed !== player.name ||
    nextFactionId !== player.factionId ||
    !sameLocationRefs(knownRefs, player.locationRefs) ||
    notes !== player.notes;

  const title = player?.name ?? t('players.newTitle');

  const close = () => useMultiplayerStore.getState().selectPlayer(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (trimmed === '' || !dirty) return;
    const saved = useMultiplayerStore.getState().upsertPlayer({
      id: player?.id,
      name: trimmed,
      factionId: nextFactionId,
      locationRefs: knownRefs,
      notes,
    });
    if (!saved) {
      showNotice(t('status.saveError'));
      return;
    }
    if (player === null) openPlayer(saved.id);
  };

  const remove = () => {
    if (!player) return;
    useMultiplayerStore.getState().deletePlayer(player.id);
    useMarkersStore.getState().clearDeletedPlayerRefs(player.id);
    useAnnotationsStore.getState().clearDeletedPlayerRefs(player.id);
  };

  const locate = () => {
    if (player && sameLocationRefs(knownRefs, player.locationRefs)) locatePlayer(player);
    else locateRefs(knownRefs);
  };

  return (
    <aside
      data-slot="player-sheet"
      aria-label={player ? t('players.editTitle') : t('players.newTitle')}
      className={SHEET_FRAME_CLASS}
    >
      <header className="flex items-start justify-between gap-2 border-b border-rule px-4 py-3">
        <h2 className="min-w-0 text-base font-semibold break-words text-sand">{title}</h2>
        <Button variant="ghost" size="icon-sm" aria-label={t('app.close')} onClick={close}>
          <X />
        </Button>
      </header>

      <form className="flex min-h-0 flex-1 flex-col" onSubmit={submit}>
        <div className="scrollbar-themed grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-4 py-4">
          <div className="grid gap-1.5">
            <Label htmlFor={`${uid}-name`}>{t('players.field.name')}</Label>
            <Input
              id={`${uid}-name`}
              value={name}
              maxLength={MAX_PLAYER_NAME_LENGTH}
              autoComplete="off"
              autoFocus={player === null}
              onChange={(event) => setName(event.target.value)}
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor={`${uid}-faction`}>{t('players.field.faction')}</Label>
            <Select value={factionValue} onValueChange={setFactionId}>
              <SelectTrigger id={`${uid}-faction`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE_VALUE}>{t('players.field.noFaction')}</SelectItem>
                {sortedFactions.map((faction) => (
                  <SelectItem key={faction.id} value={faction.id}>
                    {faction.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor={`${uid}-location`}>{t('players.field.location')}</Label>
            {refRows.length === 0 ? (
              <p className="m-0 text-sm text-ochre">{t('players.field.noLocation')}</p>
            ) : (
              <ul className="m-0 grid list-none gap-px p-0">
                {refRows.map(({ ref, name: refName }) => (
                  <li key={locationRefKey(ref)} className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => locateRef(ref)}
                      className="flex min-w-0 flex-1 items-center gap-2 rounded-[2px] px-1.5 py-1 text-left text-sm text-sand outline-none hover:bg-ink focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {ref.kind === 'marker' ? (
                        <MapPin aria-hidden="true" className="size-3.5 shrink-0 text-ochre" />
                      ) : (
                        <Landmark aria-hidden="true" className="size-3.5 shrink-0 text-ochre" />
                      )}
                      <span className="min-w-0 break-words">{refName}</span>
                    </button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={t('players.field.removeLocation', { name: refName })}
                      onClick={() => removeLocation(ref)}
                    >
                      <X />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <select
              id={`${uid}-location`}
              aria-label={t('players.field.addLocation')}
              value=""
              disabled={knownRefs.length >= MAX_PLAYER_LOCATION_REFS}
              onChange={(event) => {
                if (event.target.value) addLocation(event.target.value);
              }}
              className="h-8 w-full rounded-lg border border-input bg-ink-surface px-2.5 text-sm text-sand outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="">{t('players.field.addLocation')}</option>
              {availableMarkers.length > 0 && (
                <optgroup label={t('players.field.locationGroupMarkers')}>
                  {availableMarkers.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label={t('players.field.locationGroupGame')}>
                {availableLocations.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </optgroup>
            </select>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="justify-self-start"
              disabled={!knownRefs.some((ref) => refPosition(ref) !== null)}
              onClick={locate}
            >
              <Eye />
              {t('players.locateBtn')}
            </Button>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor={`${uid}-notes`}>{t('players.field.notes')}</Label>
            <Textarea
              id={`${uid}-notes`}
              value={notes}
              maxLength={MAX_NOTES_LENGTH}
              onChange={(event) => setNotes(event.target.value)}
            />
          </div>

          {(ownedMarkers.length > 0 || ownedLocations.length > 0) && (
            <section className="border-t border-rule pt-3">
              <h3 className="text-[13px] font-medium text-ochre">
                {t('players.field.ownedBases')}
              </h3>
              <ul className="m-0 mt-1.5 grid list-none gap-px p-0">
                {ownedMarkers.map((marker) => (
                  <li key={`m-${marker.id}`}>
                    <button
                      type="button"
                      onClick={() => openAndCenterMarker(marker.id)}
                      className="flex w-full items-center gap-2 rounded-[2px] px-1.5 py-1 text-left text-sm text-sand outline-none hover:bg-ink focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <MapPin aria-hidden="true" className="size-3.5 shrink-0 text-ochre" />
                      <span className="min-w-0 break-words">{marker.name}</span>
                    </button>
                  </li>
                ))}
                {ownedLocations.map((location) => (
                  <li key={`l-${location.id}`}>
                    <button
                      type="button"
                      onClick={() => openAndCenterLocation(location.id)}
                      className="flex w-full items-center gap-2 rounded-[2px] px-1.5 py-1 text-left text-sm text-sand outline-none hover:bg-ink focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Landmark aria-hidden="true" className="size-3.5 shrink-0 text-ochre" />
                      <span className="min-w-0 break-words">{location.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <footer className="flex flex-wrap justify-end gap-2 border-t border-rule px-4 py-3">
          {player && (
            <Button type="button" variant="outline" onClick={() => setConfirmDelete(true)}>
              <Trash2 />
              {t('app.delete')}
            </Button>
          )}
          <Button type="submit" disabled={trimmed === '' || !dirty}>
            {t('app.save')}
          </Button>
        </footer>
      </form>

      {player && (
        <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t('players.deleteTitle')}</AlertDialogTitle>
              <AlertDialogDescription>
                {t('players.deleteBody', { name: player.name })}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t('app.cancel')}</AlertDialogCancel>
              <AlertDialogAction onClick={remove}>{t('app.delete')}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </aside>
  );
}

export function PlayerSheet() {
  const selectedId = useMultiplayerStore((s) => s.selectedPlayerId);
  const player = useMultiplayerStore((s) =>
    s.selectedPlayerId === null ? undefined : multiplayerById(s.players, s.selectedPlayerId),
  );
  if (selectedId === NEW_ENTITY_ID) return <PlayerForm key={NEW_ENTITY_ID} player={null} />;
  if (selectedId !== null && player) return <PlayerForm key={player.id} player={player} />;
  return null;
}
