import { RotateCcw } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { NAMED_BUILTIN_STATUSES, statusLabel } from '@/features/game-locations/ui/statusLabel';
import { useAnnotationsStore } from '@/features/user-annotations/state/annotationsStore';
import { useI18n, type MessageKey } from '@/i18n';
import { useSharedCustomFilters } from '@/lib/customFiltersBridge';
import { FONT_CATALOG, fontStackFor, isKnownFontId } from '@/themes/fontCatalog';
import {
  DEFAULT_CITY_LABEL_COLOR,
  DEFAULT_MARKER_LABELS,
  DEFAULT_STATUS_COLORS,
  MAX_DIMMED_OPACITY,
  MAX_LABEL_SIZE,
  MIN_DIMMED_OPACITY,
  MIN_LABEL_SIZE,
  type MarkerLabelPosition,
} from '../model/settings';
import { useSettingsStore } from '../state/settingsStore';
import { ColorField } from './ColorField';

const THEME_DEFAULT = '__theme__';
const FALLBACK_COLOR = '#808080';
const POSITIONS: readonly MarkerLabelPosition[] = ['top', 'bottom', 'hidden'];

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="grid gap-3">
      <div>
        <h3 id={id} className="text-sm font-semibold text-sand">
          {title}
        </h3>
        {description && <p className="mt-1 text-xs text-ochre">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function CityLabelColorField() {
  const color = useSettingsStore((s) => s.cityLabelColor);
  const setColor = useSettingsStore((s) => s.setCityLabelColor);
  const resetColor = useSettingsStore((s) => s.resetCityLabelColor);
  const { t } = useI18n();
  const uid = useId();
  return (
    <ColorField
      id={uid}
      label={t('settings.labels.cityColor')}
      value={color}
      resetLabel={`${t('app.reset')} - ${t('settings.labels.cityColor')}`}
      resetDisabled={color === DEFAULT_CITY_LABEL_COLOR}
      onChange={setColor}
      onReset={resetColor}
    />
  );
}

function MarkerLabelsSection() {
  const defaults = useSettingsStore((s) => s.markerLabelDefaults);
  const setDefaults = useSettingsStore((s) => s.setMarkerLabelDefaults);
  const resetDefaults = useSettingsStore((s) => s.resetMarkerLabelDefaults);
  const { t } = useI18n();
  const uid = useId();
  const isDefault =
    defaults.position === DEFAULT_MARKER_LABELS.position &&
    defaults.size === DEFAULT_MARKER_LABELS.size &&
    defaults.color === DEFAULT_MARKER_LABELS.color &&
    defaults.font === DEFAULT_MARKER_LABELS.font;

  return (
    <Section title={t('settings.labels.heading')} description={t('settings.labels.desc')}>
      <div className="grid gap-3 rounded-md border border-rule bg-ink p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label htmlFor={`${uid}-position`} className="text-sm font-normal text-sand">
            {t('markers.labelStyle.position')}
          </Label>
          <Select
            value={defaults.position}
            onValueChange={(value) => setDefaults({ position: value as MarkerLabelPosition })}
          >
            <SelectTrigger id={`${uid}-position`} className="h-8 w-44 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {POSITIONS.map((position) => (
                <SelectItem key={position} value={position}>
                  {t(`markers.labelStyle.${position}` as MessageKey)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-1">
          <div className="flex items-center justify-between text-sm text-sand">
            <span id={`${uid}-size`}>{t('markers.labelStyle.size')}</span>
            <span className="text-xs text-ochre tabular-nums">{defaults.size} px</span>
          </div>
          <Slider
            min={MIN_LABEL_SIZE}
            max={MAX_LABEL_SIZE}
            step={1}
            value={[defaults.size]}
            aria-labelledby={`${uid}-size`}
            valueText={(value) => `${value} px`}
            onValueChange={([value]) => setDefaults({ size: value ?? DEFAULT_MARKER_LABELS.size })}
          />
        </div>

        <ColorField
          id={`${uid}-color`}
          label={t('markers.labelStyle.color')}
          value={defaults.color}
          onChange={(color) => setDefaults({ color })}
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label htmlFor={`${uid}-font`} className="text-sm font-normal text-sand">
            {t('markers.labelStyle.font')}
          </Label>
          <Select
            value={defaults.font ?? THEME_DEFAULT}
            onValueChange={(value) =>
              setDefaults({ font: value !== THEME_DEFAULT && isKnownFontId(value) ? value : null })
            }
          >
            <SelectTrigger
              id={`${uid}-font`}
              className="h-8 w-52 text-sm"
              style={defaults.font ? { fontFamily: fontStackFor(defaults.font) } : undefined}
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

        <div className="flex justify-end">
          <Button variant="ghost" size="sm" disabled={isDefault} onClick={resetDefaults}>
            <RotateCcw className="size-3.5" />
            {t('app.reset')}
          </Button>
        </div>
      </div>
    </Section>
  );
}

function ColorsSection() {
  const statusColors = useSettingsStore((s) => s.statusColors);
  const tagColors = useSettingsStore((s) => s.tagColors);
  const setStatusColor = useSettingsStore((s) => s.setStatusColor);
  const resetStatusColor = useSettingsStore((s) => s.resetStatusColor);
  const setTagColor = useSettingsStore((s) => s.setTagColor);
  const removeTagColor = useSettingsStore((s) => s.removeTagColor);
  const customStatuses = useAnnotationsStore((s) => s.customStatuses);
  const customFilters = useSharedCustomFilters((s) => s.filters);
  const { t } = useI18n();
  const uid = useId();
  const statuses = [...NAMED_BUILTIN_STATUSES, ...customStatuses];

  return (
    <Section title={t('settings.colors.heading')} description={t('settings.colors.desc')}>
      <div className="grid gap-1.5">
        <h4 className="text-[13px] font-medium text-ochre">{t('locations.statusFilter')}</h4>
        {statuses.map((status) => {
          const color = Object.hasOwn(statusColors, status) ? statusColors[status] : undefined;
          const label = statusLabel(status, t);
          const isBuiltinDefault =
            Object.hasOwn(DEFAULT_STATUS_COLORS, status) && color === DEFAULT_STATUS_COLORS[status];
          return (
            <ColorField
              key={status}
              id={`${uid}-status-${status}`}
              label={label}
              value={color ?? FALLBACK_COLOR}
              unset={color === undefined}
              resetLabel={`${t('app.reset')} — ${label}`}
              resetDisabled={color === undefined || isBuiltinDefault}
              onChange={(value) => setStatusColor(status, value)}
              onReset={() => resetStatusColor(status)}
            />
          );
        })}
      </div>

      <div className="grid gap-1.5">
        <h4 className="text-[13px] font-medium text-ochre">{t('locations.customFilters')}</h4>
        {customFilters.length === 0 ? (
          <p className="m-0 text-xs text-ochre">{t('markers.customFilterEmpty')}</p>
        ) : (
          customFilters.map((filter) => {
            const color = Object.hasOwn(tagColors, filter) ? tagColors[filter] : undefined;
            return (
              <ColorField
                key={filter}
                id={`${uid}-tag-${filter}`}
                label={filter}
                value={color ?? FALLBACK_COLOR}
                unset={color === undefined}
                resetLabel={`${t('app.reset')} — ${filter}`}
                resetDisabled={color === undefined}
                onChange={(value) => setTagColor(filter, value)}
                onReset={() => removeTagColor(filter)}
              />
            );
          })
        )}
      </div>
    </Section>
  );
}

function DimmedSection() {
  const opacity = useSettingsStore((s) => s.dimmedLocationOpacity);
  const setOpacity = useSettingsStore((s) => s.setDimmedLocationOpacity);
  const { t } = useI18n();
  const uid = useId();
  const percent = Math.round(opacity * 100);

  return (
    <Section title={t('settings.dimmed.heading')} description={t('settings.dimmed.desc')}>
      <div className="grid gap-1 rounded-md border border-rule bg-ink p-3">
        <div className="flex items-center justify-between text-sm text-sand">
          <span id={`${uid}-opacity`}>{t('settings.dimmed.heading')}</span>
          <span className="text-xs text-ochre tabular-nums">{percent} %</span>
        </div>
        <Slider
          min={Math.round(MIN_DIMMED_OPACITY * 100)}
          max={Math.round(MAX_DIMMED_OPACITY * 100)}
          step={1}
          value={[percent]}
          aria-labelledby={`${uid}-opacity`}
          valueText={(value) => `${value} %`}
          onValueChange={([value]) => setOpacity((value ?? 0) / 100)}
        />
      </div>
    </Section>
  );
}

export function LabelsPanel() {
  return (
    <div className="grid gap-6">
      <MarkerLabelsSection />
      <CityLabelColorField />
      <ColorsSection />
      <DimmedSection />
    </div>
  );
}
