import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useId, useMemo, useState, type FormEvent } from 'react';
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
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  DEFAULT_RACE_COLOR,
  isCustomRaceNameTaken,
  MAX_CUSTOM_RACES,
  MAX_RACE_NAME_LENGTH,
  type CustomRace,
} from '@/features/multiplayer/model/multiplayer';
import { useMultiplayerStore } from '@/features/multiplayer/state/multiplayerStore';
import { useI18n, type MessageKey } from '@/i18n';
import { showNotice } from '@/lib/transientNotice';
import { DEFAULT_DIPLOMACY_COLORS, type DiplomacyColors } from '../model/settings';
import { useSettingsStore } from '../state/settingsStore';
import { ColorField } from './ColorField';

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const STANCES: readonly (keyof DiplomacyColors)[] = ['war', 'ally', 'peace'];

function ColorInput({
  value,
  label,
  onChange,
}: {
  value: string;
  label: string;
  onChange(value: string): void;
}) {
  return (
    <input
      type="color"
      aria-label={label}
      value={HEX_COLOR.test(value) ? value.toLowerCase() : DEFAULT_RACE_COLOR}
      onChange={(event) => {
        if (HEX_COLOR.test(event.target.value)) onChange(event.target.value.toLowerCase());
      }}
      className="h-8 w-10 shrink-0 cursor-pointer rounded-[2px] border border-rule-strong bg-ink p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    />
  );
}

function CustomRaceRow({
  race,
  races,
  onDelete,
}: {
  race: CustomRace;
  races: readonly CustomRace[];
  onDelete(race: CustomRace): void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState(race.name);
  const [color, setColor] = useState(race.color);
  const trimmed = name.trim();
  const dirty = trimmed !== race.name || color !== race.color;
  const valid = trimmed !== '' && !isCustomRaceNameTaken(trimmed, races, race.id);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!dirty || !valid) return;
    const saved = useMultiplayerStore
      .getState()
      .upsertCustomRace({ id: race.id, name: trimmed, color });
    if (!saved) showNotice(t('status.saveError'));
  };

  return (
    <li>
      <form
        onSubmit={submit}
        className="flex flex-wrap items-center gap-2 rounded-md border border-rule bg-ink-surface px-3 py-1.5"
      >
        <ColorInput
          value={color}
          label={t('settings.races.colorAria', { name: race.name })}
          onChange={setColor}
        />
        <Input
          value={name}
          maxLength={MAX_RACE_NAME_LENGTH}
          autoComplete="off"
          aria-label={t('settings.races.nameAria', { name: race.name })}
          aria-invalid={!valid}
          className="h-8 min-w-0 flex-1 basis-40 text-sm"
          onChange={(event) => setName(event.target.value)}
        />
        <div className="flex shrink-0 items-center gap-1">
          <Button type="submit" variant="outline" size="sm" disabled={!dirty || !valid}>
            {t('app.save')}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t('settings.races.deleteAria', { name: race.name })}
            title={t('app.delete')}
            onClick={() => onDelete(race)}
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      </form>
    </li>
  );
}

export function RacesDiplomacyPanel() {
  const customRaces = useMultiplayerStore((s) => s.customRaces);
  const players = useMultiplayerStore((s) => s.players);
  const factions = useMultiplayerStore((s) => s.factions);
  const showDiplomacyOnMap = useSettingsStore((s) => s.showDiplomacyOnMap);
  const setShowDiplomacyOnMap = useSettingsStore((s) => s.setShowDiplomacyOnMap);
  const diplomacyColors = useSettingsStore((s) => s.diplomacyColors);
  const setDiplomacyColor = useSettingsStore((s) => s.setDiplomacyColor);
  const resetDiplomacyColors = useSettingsStore((s) => s.resetDiplomacyColors);
  const { locale, t } = useI18n();
  const uid = useId();
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(DEFAULT_RACE_COLOR);
  const [pendingDelete, setPendingDelete] = useState<CustomRace | null>(null);

  const races = useMemo(() => {
    const collator = new Intl.Collator(locale, { numeric: true });
    return Object.values(customRaces).sort((a, b) => collator.compare(a.name, b.name));
  }, [customRaces, locale]);

  const trimmedNew = newName.trim();
  const duplicate = trimmedNew !== '' && isCustomRaceNameTaken(trimmedNew, races);
  const full = races.length >= MAX_CUSTOM_RACES;

  const addRace = (event: FormEvent) => {
    event.preventDefault();
    if (trimmedNew === '' || duplicate || full) return;
    const saved = useMultiplayerStore
      .getState()
      .upsertCustomRace({ name: trimmedNew, color: newColor });
    if (!saved) {
      showNotice(t('status.saveError'));
      return;
    }
    setNewName('');
  };

  const affected = pendingDelete
    ? {
        players: Object.values(players).filter((p) => p.raceId === pendingDelete.id).length,
        factions: Object.values(factions).filter((f) => f.hostileRaceIds.includes(pendingDelete.id))
          .length,
      }
    : { players: 0, factions: 0 };

  const colorsChanged = STANCES.some(
    (stance) => diplomacyColors[stance] !== DEFAULT_DIPLOMACY_COLORS[stance],
  );

  return (
    <div className="grid gap-6">
      <section className="grid gap-3">
        <div>
          <h3 className="text-sm font-semibold text-sand">{t('settings.races.heading')}</h3>
          <p className="mt-1 text-xs text-ochre">{t('settings.races.desc')}</p>
        </div>

        <form
          onSubmit={addRace}
          className="flex flex-wrap items-end gap-2 rounded-md border border-rule bg-ink px-3 py-2"
        >
          <div className="grid min-w-0 flex-1 basis-48 gap-1">
            <Label htmlFor={`${uid}-new-name`} className="text-xs font-normal text-ochre">
              {t('settings.races.nameLabel')}
            </Label>
            <Input
              id={`${uid}-new-name`}
              value={newName}
              maxLength={MAX_RACE_NAME_LENGTH}
              autoComplete="off"
              placeholder={t('settings.races.namePlaceholder')}
              aria-invalid={duplicate}
              aria-describedby={duplicate ? `${uid}-duplicate` : undefined}
              className="h-8 text-sm"
              onChange={(event) => setNewName(event.target.value)}
            />
          </div>
          <div className="grid gap-1">
            <span className="text-xs text-ochre" aria-hidden="true">
              {t('settings.races.colorLabel')}
            </span>
            <ColorInput
              value={newColor}
              label={t('settings.races.colorLabel')}
              onChange={setNewColor}
            />
          </div>
          <Button
            type="submit"
            variant="outline"
            size="sm"
            className="h-8"
            disabled={trimmedNew === '' || duplicate || full}
          >
            <Plus className="size-3.5" />
            {t('settings.races.addBtn')}
          </Button>
          {duplicate && (
            <p id={`${uid}-duplicate`} className="m-0 w-full text-xs text-rust">
              {t('settings.races.duplicate')}
            </p>
          )}
          {full && (
            <p className="m-0 w-full text-xs text-ochre">
              {t('races.limitReached', { max: MAX_CUSTOM_RACES })}
            </p>
          )}
        </form>

        {races.length === 0 ? (
          <p className="m-0 text-sm text-ochre">{t('settings.races.empty')}</p>
        ) : (
          <ul className="m-0 grid list-none gap-1.5 p-0">
            {races.map((race) => (
              <CustomRaceRow
                key={`${race.id}-${race.updatedAt}`}
                race={race}
                races={races}
                onDelete={setPendingDelete}
              />
            ))}
          </ul>
        )}
      </section>

      <section className="grid gap-3 border-t border-rule pt-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-sand">
              {t('settings.diplomacyMap.heading')}
            </h3>
            <p className="mt-1 text-xs text-ochre">{t('settings.diplomacyMap.desc')}</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={!colorsChanged}
            onClick={resetDiplomacyColors}
          >
            <RotateCcw className="size-3.5" />
            {t('settings.diplomacyMap.reset')}
          </Button>
        </div>
        <div className="flex items-center gap-2 rounded-md border border-rule bg-ink px-3 py-2">
          <Checkbox
            id={`${uid}-show-diplomacy`}
            checked={showDiplomacyOnMap}
            onCheckedChange={(checked) => setShowDiplomacyOnMap(checked === true)}
          />
          <Label htmlFor={`${uid}-show-diplomacy`} className="cursor-pointer text-sm">
            {t('settings.diplomacyMap.show')}
          </Label>
        </div>
        <div className="grid gap-1.5">
          {STANCES.map((stance) => (
            <ColorField
              key={stance}
              id={`${uid}-color-${stance}`}
              label={t(`settings.diplomacyMap.${stance}` as MessageKey)}
              value={diplomacyColors[stance]}
              onChange={(color) => setDiplomacyColor(stance, color)}
            />
          ))}
        </div>
      </section>

      <AlertDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('settings.races.deleteTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('settings.races.deleteBody', {
                name: pendingDelete?.name ?? '',
                players: t('players.countUnit', { count: affected.players }),
                factions: t('factions.countUnit', { count: affected.factions }),
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('app.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingDelete)
                  useMultiplayerStore.getState().deleteCustomRace(pendingDelete.id);
                setPendingDelete(null);
              }}
            >
              {t('app.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
