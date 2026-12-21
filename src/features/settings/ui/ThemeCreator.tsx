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
import { Slider } from '@/components/ui/slider';
import { useI18n, type MessageKey } from '@/i18n';
import { FONT_CATALOG, isKnownFontId, type FontId } from '@/themes/fontCatalog';
import { contrastRatio } from '@/lib/color';
import type { CustomThemeInput } from '@/themes/themeCatalog';
import { createCustomId } from '@/lib/customId';
import { MAX_CUSTOM_THEMES } from '../model/settings';
import { useSettingsStore } from '../state/settingsStore';
import { ColorField } from './ColorField';

type ColorKey = 'ink' | 'inkRaised' | 'inkSurface' | 'sand' | 'ochre' | 'rust' | 'ruleStrong';

const COLOR_FIELDS: readonly { key: ColorKey; label: MessageKey }[] = [
  { key: 'ink', label: 'settings.theme.colorBg' },
  { key: 'inkRaised', label: 'settings.theme.colorPanel' },
  { key: 'inkSurface', label: 'settings.theme.colorControl' },
  { key: 'sand', label: 'settings.theme.colorText' },
  { key: 'ochre', label: 'settings.theme.colorMuted' },
  { key: 'rust', label: 'settings.theme.colorAccent' },
  { key: 'ruleStrong', label: 'settings.theme.colorBorder' },
];

const INITIAL_THEME: Omit<CustomThemeInput, 'id' | 'name'> = {
  ink: '#1b1814',
  inkRaised: '#231f1a',
  inkSurface: '#2b2620',
  sand: '#d9c9a8',
  ochre: '#a58a5f',
  rust: '#df956d',
  ruleStrong: '#8b7961',
  radiusPx: 2,
  panelOpacity: 1,
  defaultFont: 'figtree',
};

export function ThemeCreator({ onDone }: { onDone(): void }) {
  const saveCustomTheme = useSettingsStore((s) => s.saveCustomTheme);
  const setThemeId = useSettingsStore((s) => s.setThemeId);
  const { t } = useI18n();
  const uid = useId();
  const [name, setName] = useState('');
  const [draft, setDraft] = useState(INITIAL_THEME);
  const atLimit = useSettingsStore((s) => s.customThemes.length >= MAX_CUSTOM_THEMES);
  const [failed, setFailed] = useState(false);

  const save = () => {
    const id = createCustomId('custom');
    if (!saveCustomTheme({ ...draft, id, name: name.trim() })) {
      setFailed(true);
      return;
    }
    setThemeId(id);
    onDone();
  };

  return (
    <section
      aria-labelledby={`${uid}-title`}
      className="grid gap-3 rounded-md border border-rule bg-ink p-3"
    >
      <h4 id={`${uid}-title`} className="text-sm font-semibold text-sand">
        {t('settings.theme.creatorTitle')}
      </h4>

      <div className="grid gap-1.5">
        <Label htmlFor={`${uid}-name`} className="text-[13px] font-normal text-ochre">
          {t('settings.theme.creatorName')}
        </Label>
        <Input
          id={`${uid}-name`}
          value={name}
          maxLength={40}
          placeholder={t('settings.theme.creatorNamePlaceholder')}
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
              ? t('settings.creator.limitReached', { max: MAX_CUSTOM_THEMES })
              : t('settings.creator.saveFailed')}
          </p>
        )}
      </div>

      <div className="grid gap-1.5 sm:grid-cols-2">
        {COLOR_FIELDS.map((field) => (
          <ColorField
            key={field.key}
            id={`${uid}-${field.key}`}
            label={t(field.label)}
            value={draft[field.key]}
            onChange={(value) => setDraft((current) => ({ ...current, [field.key]: value }))}
          />
        ))}
      </div>

      <div className="grid gap-1">
        <div className="flex items-center justify-between text-[13px] text-ochre">
          <span id={`${uid}-opacity`}>{t('settings.theme.opacity')}</span>
          <span className="tabular-nums">{Math.round(draft.panelOpacity * 100)} %</span>
        </div>
        <Slider
          min={65}
          max={100}
          step={1}
          value={[Math.round(draft.panelOpacity * 100)]}
          aria-labelledby={`${uid}-opacity`}
          valueText={(value) => `${value} %`}
          onValueChange={([value]) =>
            setDraft((current) => ({ ...current, panelOpacity: (value ?? 100) / 100 }))
          }
        />
      </div>

      <div className="grid gap-1">
        <div className="flex items-center justify-between text-[13px] text-ochre">
          <span id={`${uid}-radius`}>{t('settings.theme.radius')}</span>
          <span className="tabular-nums">{draft.radiusPx} px</span>
        </div>
        <Slider
          min={0}
          max={12}
          step={1}
          value={[draft.radiusPx]}
          aria-labelledby={`${uid}-radius`}
          valueText={(value) => `${value} px`}
          onValueChange={([value]) => setDraft((current) => ({ ...current, radiusPx: value ?? 0 }))}
        />
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor={`${uid}-font`} className="text-[13px] font-normal text-ochre">
          {t('settings.theme.defaultFont')}
        </Label>
        <Select
          value={draft.defaultFont}
          onValueChange={(value) => {
            if (isKnownFontId(value)) {
              setDraft((current) => ({ ...current, defaultFont: value as FontId }));
            }
          }}
        >
          <SelectTrigger id={`${uid}-font`} className="h-8 w-full text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FONT_CATALOG.map((font) => (
              <SelectItem key={font.id} value={font.id} style={{ fontFamily: font.stack }}>
                {font.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <p role="status" className="m-0 text-xs text-ochre tabular-nums">
        {t('settings.theme.contrastInfo', {
          ratio: contrastRatio(draft.sand, draft.inkRaised).toFixed(1),
        })}
      </p>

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
