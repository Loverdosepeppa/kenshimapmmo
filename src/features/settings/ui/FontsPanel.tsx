import { RotateCcw } from 'lucide-react';
import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useI18n, type MessageKey } from '@/i18n';
import { FONT_CATALOG, FONT_ZONES, fontStackFor, isKnownFontId } from '@/themes/fontCatalog';
import { useSettingsStore } from '../state/settingsStore';

const THEME_DEFAULT = '__theme__';

export function FontsPanel() {
  const fontOverrides = useSettingsStore((s) => s.fontOverrides);
  const setFontOverride = useSettingsStore((s) => s.setFontOverride);
  const resetFontOverrides = useSettingsStore((s) => s.resetFontOverrides);
  const { t } = useI18n();
  const uid = useId();
  const customized = FONT_ZONES.some((zone) => fontOverrides[zone] !== null);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-sand">{t('settings.fonts.heading')}</h3>
          <p className="mt-1 text-xs text-ochre">{t('settings.fonts.desc')}</p>
        </div>
        <Button variant="outline" size="sm" disabled={!customized} onClick={resetFontOverrides}>
          <RotateCcw className="size-3.5" />
          {t('settings.fonts.resetAll')}
        </Button>
      </div>

      <div className="grid gap-2">
        {FONT_ZONES.map((zone) => {
          const current = fontOverrides[zone];
          return (
            <div
              key={zone}
              className="bg-ink-surface flex flex-wrap items-center justify-between gap-2 rounded-md border border-rule px-3 py-2"
            >
              <Label htmlFor={`${uid}-${zone}`} className="text-sm font-normal text-sand">
                {t(`settings.fonts.zone.${zone}` as MessageKey)}
              </Label>
              <Select
                value={current ?? THEME_DEFAULT}
                onValueChange={(value) =>
                  setFontOverride(
                    zone,
                    value !== THEME_DEFAULT && isKnownFontId(value) ? value : null,
                  )
                }
              >
                <SelectTrigger
                  id={`${uid}-${zone}`}
                  className="h-8 w-52 text-sm"
                  style={current ? { fontFamily: fontStackFor(current) } : undefined}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={THEME_DEFAULT}>{t('settings.fonts.themeDefault')}</SelectItem>
                  {FONT_CATALOG.map((font) => (
                    <SelectItem key={font.id} value={font.id} style={{ fontFamily: font.stack }}>
                      {font.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          );
        })}
      </div>
    </div>
  );
}
