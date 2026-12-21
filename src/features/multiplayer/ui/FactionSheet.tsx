import { Highlighter, Landmark, MapPin, Trash2, X } from 'lucide-react';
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
import { Textarea } from '@/components/ui/textarea';
import { getGameLocation } from '@/data/game/loadLocations';
import { displayLocationName } from '@/features/game-locations/model/filterLocations';
import { openAndCenterLocation } from '@/features/game-locations/ui/openAndCenterLocation';
import { useMarkersStore } from '@/features/markers/state/markersStore';
import { openAndCenterMarker } from '@/features/markers/ui/openAndCenterMarker';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import { useAnnotationsStore } from '@/features/user-annotations/state/annotationsStore';
import { useI18n } from '@/i18n';
import { showNotice } from '@/lib/transientNotice';
import {
  DEFAULT_FACTION_COLOR,
  MAX_FACTION_NAME_LENGTH,
  MAX_NOTES_LENGTH,
  multiplayerById,
  type ServerFaction,
} from '../model/multiplayer';
import { useMultiplayerStore } from '../state/multiplayerStore';
import {
  collectFactionTargets,
  locateAndHighlightFaction,
  locatePlayer,
  NEW_ENTITY_ID,
  openFaction,
  openPlayer,
} from './locateHelper';

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

function FactionForm({ faction }: { faction: ServerFaction | null }) {
  const players = useMultiplayerStore((s) => s.players);
  const highlightedHere = useMultiplayerStore(
    (s) =>
      faction !== null &&
      s.mapHighlight.kind === 'faction' &&
      s.mapHighlight.factionId === faction.id,
  );
  const markers = useMarkersStore((s) => s.markers);
  const annotations = useAnnotationsStore((s) => s.annotations);
  const nomenclature = useSettingsStore((s) => s.nomenclature);
  const { locale, t } = useI18n();
  const uid = useId();

  const [name, setName] = useState(faction?.name ?? '');
  const [color, setColor] = useState(faction?.color ?? DEFAULT_FACTION_COLOR);
  const [description, setDescription] = useState(faction?.description ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const naming = useMemo(() => ({ mode: nomenclature, locale }), [nomenclature, locale]);
  const collator = useMemo(() => new Intl.Collator(locale, { numeric: true }), [locale]);

  const targets = useMemo(
    () =>
      faction === null
        ? null
        : collectFactionTargets(faction.id, { players, markers, annotations }),
    [faction, players, markers, annotations],
  );
  const members = useMemo(
    () =>
      (targets?.playerIds ?? [])
        .flatMap((id) => multiplayerById(players, id) ?? [])
        .sort((a, b) => collator.compare(a.name, b.name)),
    [targets, players, collator],
  );
  const territories = useMemo(() => {
    const items = [
      ...(targets?.markerIds ?? []).flatMap((id) => {
        const marker = multiplayerById(markers, id);
        return marker ? [{ key: `m-${id}`, kind: 'marker' as const, id, label: marker.name }] : [];
      }),
      ...(targets?.locationIds ?? []).flatMap((id) => {
        const location = getGameLocation(id);
        return location
          ? [
              {
                key: `l-${id}`,
                kind: 'location' as const,
                id,
                label: displayLocationName(location, naming),
              },
            ]
          : [];
      }),
    ];
    return items.sort((a, b) => collator.compare(a.label, b.label));
  }, [targets, markers, naming, collator]);

  const trimmed = name.trim();
  const validColor = HEX_COLOR.test(color);
  const dirty =
    faction === null ||
    trimmed !== faction.name ||
    color.toLowerCase() !== faction.color ||
    description !== faction.description;

  const close = () => useMultiplayerStore.getState().selectFaction(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (trimmed === '' || !validColor || !dirty) return;
    const saved = useMultiplayerStore
      .getState()
      .upsertFaction({ id: faction?.id, name: trimmed, color: color.toLowerCase(), description });
    if (!saved) {
      showNotice(t('status.saveError'));
      return;
    }
    if (faction === null) openFaction(saved.id);
  };

  const remove = () => {
    if (!faction) return;
    useMultiplayerStore.getState().deleteFaction(faction.id);
    useMarkersStore.getState().clearDeletedFactionRefs(faction.id);
    useAnnotationsStore.getState().clearDeletedFactionRefs(faction.id);
  };

  const toggleHighlight = () => {
    if (!faction) return;
    if (highlightedHere) useMultiplayerStore.getState().clearHighlight();
    else locateAndHighlightFaction(faction.id);
  };

  return (
    <aside
      data-slot="faction-sheet"
      aria-label={faction ? t('factions.editTitle') : t('factions.newTitle')}
      className={SHEET_FRAME_CLASS}
    >
      <header className="flex items-start justify-between gap-2 border-b border-rule px-4 py-3">
        <h2 className="min-w-0 text-base font-semibold break-words text-sand">
          {faction?.name ?? t('factions.newTitle')}
        </h2>
        <Button variant="ghost" size="icon-sm" aria-label={t('app.close')} onClick={close}>
          <X />
        </Button>
      </header>

      <form className="flex min-h-0 flex-1 flex-col" onSubmit={submit}>
        <div className="scrollbar-themed grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-4 py-4">
          <div className="grid gap-1.5">
            <Label htmlFor={`${uid}-name`}>{t('factions.field.name')}</Label>
            <Input
              id={`${uid}-name`}
              value={name}
              maxLength={MAX_FACTION_NAME_LENGTH}
              autoComplete="off"
              autoFocus={faction === null}
              onChange={(event) => setName(event.target.value)}
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor={`${uid}-color-hex`}>{t('factions.field.color')}</Label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label={t('factions.field.color')}
                value={validColor ? color.toLowerCase() : DEFAULT_FACTION_COLOR}
                onChange={(event) => setColor(event.target.value)}
                className="h-8 w-10 shrink-0 cursor-pointer rounded-lg border border-input bg-transparent p-0.5"
              />
              <Input
                id={`${uid}-color-hex`}
                value={color}
                maxLength={7}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={!validColor}
                className="tabular-nums"
                onChange={(event) => setColor(event.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor={`${uid}-description`}>{t('factions.field.description')}</Label>
            <Textarea
              id={`${uid}-description`}
              value={description}
              maxLength={MAX_NOTES_LENGTH}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>

          {faction && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="justify-self-start"
                aria-pressed={highlightedHere}
                onClick={toggleHighlight}
              >
                <Highlighter />
                {highlightedHere ? t('factions.clearHighlight') : t('factions.highlightBtn')}
              </Button>

              <section className="border-t border-rule pt-3">
                <h3 className="text-[13px] font-medium text-ochre">
                  {t('factions.members', { count: members.length })}
                </h3>
                {members.length === 0 ? (
                  <p className="mt-1.5 text-sm text-ochre">{t('factions.noMembers')}</p>
                ) : (
                  <ul className="m-0 mt-1.5 grid list-none gap-px p-0">
                    {members.map((member) => (
                      <li key={member.id}>
                        <button
                          type="button"
                          onClick={() => {
                            if (openPlayer(member.id)) locatePlayer(member);
                          }}
                          className="flex w-full items-center gap-2 rounded-[2px] px-1.5 py-1 text-left text-sm text-sand outline-none hover:bg-ink focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <span className="min-w-0 break-words">{member.name}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="border-t border-rule pt-3">
                <h3 className="text-[13px] font-medium text-ochre">
                  {t('factions.territories', { count: territories.length })}
                </h3>
                {territories.length === 0 ? (
                  <p className="mt-1.5 text-sm text-ochre">{t('factions.noTerritories')}</p>
                ) : (
                  <ul className="m-0 mt-1.5 grid list-none gap-px p-0">
                    {territories.map((item) => (
                      <li key={item.key}>
                        <button
                          type="button"
                          onClick={() =>
                            item.kind === 'marker'
                              ? openAndCenterMarker(item.id)
                              : openAndCenterLocation(item.id)
                          }
                          className="flex w-full items-center gap-2 rounded-[2px] px-1.5 py-1 text-left text-sm text-sand outline-none hover:bg-ink focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {item.kind === 'marker' ? (
                            <MapPin aria-hidden="true" className="size-3.5 shrink-0 text-ochre" />
                          ) : (
                            <Landmark aria-hidden="true" className="size-3.5 shrink-0 text-ochre" />
                          )}
                          <span className="min-w-0 break-words">{item.label}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}
        </div>

        <footer className="flex flex-wrap justify-end gap-2 border-t border-rule px-4 py-3">
          {faction && (
            <Button type="button" variant="outline" onClick={() => setConfirmDelete(true)}>
              <Trash2 />
              {t('app.delete')}
            </Button>
          )}
          <Button type="submit" disabled={trimmed === '' || !validColor || !dirty}>
            {t('app.save')}
          </Button>
        </footer>
      </form>

      {faction && (
        <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t('factions.deleteTitle')}</AlertDialogTitle>
              <AlertDialogDescription>
                {t('factions.deleteBody', { name: faction.name })}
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

export function FactionSheet() {
  const selectedId = useMultiplayerStore((s) => s.selectedFactionId);
  const faction = useMultiplayerStore((s) =>
    s.selectedFactionId === null ? undefined : multiplayerById(s.factions, s.selectedFactionId),
  );
  if (selectedId === NEW_ENTITY_ID) return <FactionForm key={NEW_ENTITY_ID} faction={null} />;
  if (selectedId !== null && faction) return <FactionForm key={faction.id} faction={faction} />;
  return null;
}
