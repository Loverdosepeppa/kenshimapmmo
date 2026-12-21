import { useId, useState } from 'react';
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
import { LocationIcon } from '@/features/game-locations/ui/LocationIcon';
import { useI18n, type MessageKey } from '@/i18n';
import {
  CATEGORY_ICON_SLOTS,
  DEFAULT_ICON_PACK_ID,
  ICON_PACK_CATALOG,
  type CategoryIconSlot,
  type CustomIconPack,
} from '@/icons/iconCatalog';
import { createCustomId } from '@/lib/customId';
import { MAX_CUSTOM_ICON_PACKS } from '../model/settings';
import { useSettingsStore } from '../state/settingsStore';
import { IconColorInput } from './IconColorInput';

type SlotDraft = { packId: string; color?: string };

function initialDrafts(): Record<CategoryIconSlot, SlotDraft> {
  const drafts = {} as Record<CategoryIconSlot, SlotDraft>;
  for (const slot of CATEGORY_ICON_SLOTS) drafts[slot] = { packId: DEFAULT_ICON_PACK_ID };
  return drafts;
}

export function IconPackCreator({ onDone }: { onDone(): void }) {
  const saveCustomIconPack = useSettingsStore((s) => s.saveCustomIconPack);
  const setIconPackId = useSettingsStore((s) => s.setIconPackId);
  const { t } = useI18n();
  const uid = useId();
  const [name, setName] = useState('');
  const [drafts, setDrafts] = useState(initialDrafts);
  const atLimit = useSettingsStore((s) => s.customIconPacks.length >= MAX_CUSTOM_ICON_PACKS);
  const [failed, setFailed] = useState(false);

  const update = (slot: CategoryIconSlot, patch: Partial<SlotDraft>) => {
    setDrafts((current) => ({ ...current, [slot]: { ...current[slot], ...patch } }));
  };

  const save = () => {
    const slots: CustomIconPack['slots'] = {};
    for (const slot of CATEGORY_ICON_SLOTS) {
      const draft = drafts[slot];
      slots[slot] = {
        packId: draft.packId,
        key: slot,
        ...(draft.color !== undefined ? { color: draft.color } : {}),
      };
    }
    const id = createCustomId('custom-icons');
    const pack: CustomIconPack = {
      id,
      name: name.trim(),
      basePackId: DEFAULT_ICON_PACK_ID,
      slots,
    };
    if (!saveCustomIconPack(pack)) {
      setFailed(true);
      return;
    }
    setIconPackId(id);
    onDone();
  };

  return (
    <section
      aria-labelledby={`${uid}-title`}
      className="grid gap-3 rounded-md border border-rule bg-ink p-3"
    >
      <h4 id={`${uid}-title`} className="text-sm font-semibold text-sand">
        {t('settings.icons.packCreatorTitle')}
      </h4>

      <div className="grid gap-1.5">
        <Label htmlFor={`${uid}-name`} className="text-[13px] font-normal text-ochre">
          {t('settings.icons.packName')}
        </Label>
        <Input
          id={`${uid}-name`}
          value={name}
          maxLength={40}
          placeholder={t('settings.icons.packNamePlaceholder')}
          autoComplete="off"
          aria-invalid={failed}
          aria-describedby={failed ? `${uid}-error` : undefined}
          className="h-8 text-sm"
          onChange={(event) => {
            setName(event.target.value);
            setFailed(false);
          }}
        />
        {failed && (
          <p id={`${uid}-error`} role="alert" className="m-0 text-[13px] text-sand">
            {atLimit
              ? t('settings.creator.limitReached', { max: MAX_CUSTOM_ICON_PACKS })
              : t('settings.creator.saveFailed')}
          </p>
        )}
      </div>

      <ul className="m-0 grid list-none gap-1.5 p-0">
        {CATEGORY_ICON_SLOTS.map((slot) => {
          const draft = drafts[slot];
          const label = t(`locations.category.${slot}` as MessageKey);
          return (
            <li
              key={slot}
              className="flex items-center gap-3 rounded-md border border-rule bg-ink-surface px-3 py-1.5"
            >
              <span
                className="flex size-7 shrink-0 items-center justify-center rounded-[2px] border border-rule bg-ink-raised text-sand"
                aria-hidden="true"
              >
                <LocationIcon
                  category={slot === 'nest' ? 'other' : slot}
                  sourceType={slot === 'nest' ? 'TOWN_NEST_MARKER' : undefined}
                  size={20}
                  packIdOverride={draft.packId}
                  colorOverride={draft.color}
                />
              </span>
              <Label
                htmlFor={`${uid}-${slot}`}
                className="min-w-0 flex-1 truncate text-sm font-normal text-sand"
              >
                {label}
              </Label>
              <Select value={draft.packId} onValueChange={(packId) => update(slot, { packId })}>
                <SelectTrigger id={`${uid}-${slot}`} className="h-8 w-44 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ICON_PACK_CATALOG.map((pack) => (
                    <SelectItem key={pack.id} value={pack.id}>
                      {pack.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <IconColorInput
                value={draft.color}
                label={`${t('settings.icons.baseColor')} — ${label}`}
                resetLabel={`${t('settings.icons.originalColor')} — ${label}`}
                onChange={(color) => update(slot, { color })}
                onReset={() =>
                  setDrafts((current) => ({ ...current, [slot]: { packId: current[slot].packId } }))
                }
              />
            </li>
          );
        })}
      </ul>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>
          {t('app.cancel')}
        </Button>
        <Button type="button" size="sm" disabled={name.trim() === ''} onClick={save}>
          {t('app.save')}
        </Button>
      </div>
    </section>
  );
}
