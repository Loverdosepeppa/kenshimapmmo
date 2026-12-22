import {
  Check,
  Globe,
  Handshake,
  Keyboard,
  Languages,
  Map as MapIcon,
  Palette,
  Plus,
  RotateCcw,
  Shapes,
  Tags,
  Trash2,
  Type,
} from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { GameCategoryId } from '@/data/game/categoryIds';
import { getNomenclatureStatus } from '@/data/game/nomenclature';
import { LocationIcon } from '@/features/game-locations/ui/LocationIcon';
import {
  detectBrowserLocale,
  SUPPORTED_LOCALES,
  useI18n,
  type LocaleId,
  type MessageKey,
} from '@/i18n';
import {
  ACTIVE_PACK_ID,
  allIconPacks,
  CATEGORY_ICON_SLOTS,
  ICON_PACK_CATALOG,
  type CategoryIconSlot,
} from '@/icons/iconCatalog';
import {
  findShortcutConflict,
  SHORTCUT_ACTIONS,
  formatShortcutLabel,
  SHORTCUT_WHITELIST,
} from '@/lib/shortcuts/whitelist';
import { onRadioGroupKeyDown, radioTabIndex } from '@/lib/keyboardGroup';
import { cn } from '@/lib/utils';
import { MAP_CATALOG, resolvePublicAssetUrl } from '@/map/mapCatalog';
import { allThemes } from '@/themes/themeCatalog';
import { useSettingsStore } from '../state/settingsStore';
import { FontsPanel } from './FontsPanel';
import { IconColorInput } from './IconColorInput';
import { IconPackCreator } from './IconPackCreator';
import { LabelsPanel } from './LabelsPanel';
import { RacesDiplomacyPanel } from './RacesDiplomacyPanel';
import { ThemeCreator } from './ThemeCreator';

const NONE_VALUE = '__none__';
const DEFAULT_PACK_VALUE = '__default__';
const PREVIEW_CATEGORIES: readonly GameCategoryId[] = [
  'town',
  'village',
  'outpost',
  'ruins',
  'camp',
  'military',
];

const TRIGGER_CLASS =
  'min-w-0 flex-none justify-center gap-1.5 px-2 py-1.5 text-center text-xs leading-tight whitespace-normal md:mb-0 md:w-full md:justify-start md:border-b-0 md:border-l-2 md:px-3 md:py-2 md:text-left md:text-[13px]';

type SettingsTab =
  | 'language'
  | 'nomenclature'
  | 'theme'
  | 'fonts'
  | 'labels'
  | 'map'
  | 'icons'
  | 'diplomacy'
  | 'shortcuts';

function CategoryIconRow({
  slot,
  packId,
  color,
  onChange,
  onColorChange,
}: {
  slot: CategoryIconSlot;
  packId: string | undefined;
  color: string | undefined;
  onChange(packId: string | null): void;
  onColorChange(color: string | undefined): void;
}) {
  const { t } = useI18n();
  const uid = useId();
  const label = t(`locations.category.${slot}` as MessageKey);
  return (
    <li className="flex items-center gap-3 rounded-md border border-rule bg-ink px-3 py-1.5">
      <span
        className="flex size-7 shrink-0 items-center justify-center rounded-[2px] border border-rule bg-ink-raised text-sand"
        aria-hidden="true"
      >
        <LocationIcon
          category={slot === 'nest' ? 'other' : slot}
          sourceType={slot === 'nest' ? 'TOWN_NEST_MARKER' : undefined}
          size={20}
        />
      </span>
      <Label htmlFor={uid} className="min-w-0 flex-1 truncate text-sm font-normal text-sand">
        {label}
      </Label>
      <Select
        value={packId && packId !== ACTIVE_PACK_ID ? packId : DEFAULT_PACK_VALUE}
        onValueChange={(value) => onChange(value === DEFAULT_PACK_VALUE ? null : value)}
      >
        <SelectTrigger id={uid} className="h-8 w-52 text-sm">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={DEFAULT_PACK_VALUE}>{t('settings.icons.useActivePack')}</SelectItem>
          {ICON_PACK_CATALOG.map((pack) => (
            <SelectItem key={pack.id} value={pack.id}>
              {pack.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <IconColorInput
        value={color}
        label={`${t('settings.icons.baseColor')} — ${label}`}
        resetLabel={`${t('settings.icons.originalColor')} — ${label}`}
        onChange={onColorChange}
        onReset={() => onColorChange(undefined)}
      />
    </li>
  );
}

export function SettingsDialog() {
  const open = useSettingsStore((s) => s.settingsOpen);
  const setOpen = useSettingsStore((s) => s.setSettingsOpen);
  const locale = useSettingsStore((s) => s.locale);
  const setLocale = useSettingsStore((s) => s.setLocale);
  const nomenclature = useSettingsStore((s) => s.nomenclature);
  const setNomenclature = useSettingsStore((s) => s.setNomenclature);
  const themeId = useSettingsStore((s) => s.themeId);
  const setThemeId = useSettingsStore((s) => s.setThemeId);
  const mapId = useSettingsStore((s) => s.mapId);
  const setMapId = useSettingsStore((s) => s.setMapId);
  const iconPackId = useSettingsStore((s) => s.iconPackId);
  const setIconPackId = useSettingsStore((s) => s.setIconPackId);
  const categoryIconOverrides = useSettingsStore((s) => s.categoryIconOverrides);
  const customIconPacks = useSettingsStore((s) => s.customIconPacks);
  const deleteCustomIconPack = useSettingsStore((s) => s.deleteCustomIconPack);
  const setCategoryIconOverride = useSettingsStore((s) => s.setCategoryIconOverride);
  const resetCategoryIconOverrides = useSettingsStore((s) => s.resetCategoryIconOverrides);
  const shortcuts = useSettingsStore((s) => s.shortcuts);
  const setShortcutsEnabled = useSettingsStore((s) => s.setShortcutsEnabled);
  const setShortcutBinding = useSettingsStore((s) => s.setShortcutBinding);
  const resetShortcutBinding = useSettingsStore((s) => s.resetShortcutBinding);
  const resetAllShortcuts = useSettingsStore((s) => s.resetAllShortcuts);
  const customThemes = useSettingsStore((s) => s.customThemes);
  const deleteCustomTheme = useSettingsStore((s) => s.deleteCustomTheme);

  const { t } = useI18n();
  const [tab, setTab] = useState<SettingsTab>('language');
  const [creating, setCreating] = useState(false);
  const [creatingPack, setCreatingPack] = useState(false);
  const iconPacks = useMemo(() => allIconPacks(customIconPacks), [customIconPacks]);
  const themes = useMemo(() => allThemes(customThemes), [customThemes]);
  const detectedLocale = useMemo(() => detectBrowserLocale(), []);
  const nomStatus = useMemo(() => getNomenclatureStatus(locale), [locale]);
  const headingId = useId();
  const languageHeadingId = `${headingId}-language`;
  const nomenclatureHeadingId = `${headingId}-nomenclature`;
  const themeHeadingId = `${headingId}-theme`;
  const mapHeadingId = `${headingId}-map`;
  const iconsHeadingId = `${headingId}-icons`;
  const themeChecked = themes.some((theme) => theme.id === themeId);
  const mapChecked = MAP_CATALOG.some((entry) => entry.id === mapId);
  const packChecked = iconPacks.some((pack) => pack.id === iconPackId);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        aria-label={t('settings.aria')}
        className="flex max-h-[88vh] w-[min(95vw,54rem)] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-[min(95vw,54rem)]"
      >
        <DialogHeader className="shrink-0 border-b border-rule px-5 py-4">
          <DialogTitle>{t('settings.title')}</DialogTitle>
          <DialogDescription className="sr-only">{t('settings.aria')}</DialogDescription>
        </DialogHeader>

        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as SettingsTab)}
          className="flex min-h-0 flex-1 flex-col md:flex-row"
        >
          <TabsList
            aria-label={t('settings.tabsAria')}
            className="scrollbar-themed grid max-h-36 shrink-0 grid-cols-2 gap-1 overflow-y-auto bg-ink p-2 sm:grid-cols-4 md:flex md:max-h-none md:w-48 md:flex-col md:justify-start md:gap-0 md:overflow-y-auto md:border-r md:border-b-0 md:p-0"
          >
            <TabsTrigger value="language" className={TRIGGER_CLASS}>
              <Languages className="size-3.5" aria-hidden="true" />
              {t('settings.tab.language')}
            </TabsTrigger>
            <TabsTrigger value="nomenclature" className={TRIGGER_CLASS}>
              <Globe className="size-3.5" aria-hidden="true" />
              {t('settings.tab.nomenclature')}
            </TabsTrigger>
            <TabsTrigger value="theme" className={TRIGGER_CLASS}>
              <Palette className="size-3.5" aria-hidden="true" />
              {t('settings.tab.theme')}
            </TabsTrigger>
            <TabsTrigger value="fonts" className={TRIGGER_CLASS}>
              <Type className="size-3.5" aria-hidden="true" />
              {t('settings.tab.fonts')}
            </TabsTrigger>
            <TabsTrigger value="labels" className={TRIGGER_CLASS}>
              <Tags className="size-3.5" aria-hidden="true" />
              {t('settings.tab.labels')}
            </TabsTrigger>
            <TabsTrigger value="map" className={TRIGGER_CLASS}>
              <MapIcon className="size-3.5" aria-hidden="true" />
              {t('settings.tab.map')}
            </TabsTrigger>
            <TabsTrigger value="icons" className={TRIGGER_CLASS}>
              <Shapes className="size-3.5" aria-hidden="true" />
              {t('settings.tab.icons')}
            </TabsTrigger>
            <TabsTrigger value="diplomacy" className={TRIGGER_CLASS}>
              <Handshake className="size-3.5" aria-hidden="true" />
              {t('settings.tab.diplomacy')}
            </TabsTrigger>
            <TabsTrigger value="shortcuts" className={TRIGGER_CLASS}>
              <Keyboard className="size-3.5" aria-hidden="true" />
              {t('settings.tab.shortcuts')}
            </TabsTrigger>
          </TabsList>

          <div className="scrollbar-themed min-h-0 min-w-0 flex-1 overflow-y-auto px-5 py-4">
            <TabsContent value="language" className="m-0 grid gap-4">
              <div>
                <h3 id={languageHeadingId} className="text-sm font-semibold text-sand">
                  {t('settings.language.heading')}
                </h3>
                <p className="mt-1 text-xs text-ochre">{t('settings.language.desc')}</p>
                <p className="mt-1 text-xs text-ochre">
                  {t('settings.language.autoDetected', { locale: detectedLocale })}
                </p>
              </div>
              <div
                className="grid grid-cols-1 gap-2 sm:grid-cols-2"
                role="radiogroup"
                aria-labelledby={languageHeadingId}
                onKeyDown={onRadioGroupKeyDown}
              >
                {SUPPORTED_LOCALES.map((entry) => {
                  const active = locale === entry.id;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      tabIndex={active ? 0 : -1}
                      onClick={() => setLocale(entry.id as LocaleId)}
                      className={cn(
                        'flex items-center justify-between rounded-md border px-3 py-2 text-left text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        active
                          ? 'border-rust bg-ink text-sand'
                          : 'border-rule-strong bg-ink-surface text-sand hover:bg-ink',
                      )}
                    >
                      <span className="truncate" lang={entry.language}>
                        {entry.nativeName}
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs text-ochre">
                        <span>{entry.id}</span>
                        {active && <Check className="size-3.5 text-rust" aria-hidden="true" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </TabsContent>

            <TabsContent value="nomenclature" className="m-0 grid gap-4">
              <div>
                <h3 id={nomenclatureHeadingId} className="text-sm font-semibold text-sand">
                  {t('settings.nomenclature.heading')}
                </h3>
                <p className="mt-1 text-xs text-ochre">{t('settings.nomenclature.desc')}</p>
              </div>
              <div
                className="grid gap-2"
                role="radiogroup"
                aria-labelledby={nomenclatureHeadingId}
                onKeyDown={onRadioGroupKeyDown}
              >
                {(
                  [
                    {
                      id: 'original',
                      title: t('settings.nomenclature.modeOriginal'),
                      desc: t('settings.nomenclature.modeOriginalDesc'),
                    },
                    {
                      id: 'official',
                      title: t('settings.nomenclature.modeOfficial'),
                      desc: t('settings.nomenclature.modeOfficialDesc'),
                    },
                  ] as const
                ).map((option) => {
                  const active = nomenclature === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      tabIndex={active ? 0 : -1}
                      onClick={() => setNomenclature(option.id)}
                      className={cn(
                        'flex items-start justify-between gap-3 rounded-md border p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        active
                          ? 'border-rust bg-ink text-sand'
                          : 'border-rule-strong bg-ink-surface text-sand hover:bg-ink',
                      )}
                    >
                      <div>
                        <div className="text-sm font-medium text-sand">{option.title}</div>
                        <div className="mt-0.5 text-xs text-ochre">{option.desc}</div>
                      </div>
                      {active && <Check className="mt-0.5 size-4 shrink-0 text-rust" />}
                    </button>
                  );
                })}
              </div>
              <div className="rounded-md border border-rule bg-ink px-3 py-2 text-xs text-ochre">
                {nomStatus.kind === 'available' &&
                  t('settings.nomenclature.statusAvailable', {
                    count: nomStatus.translatedLocations,
                  })}
                {nomStatus.kind === 'regional-fallback' &&
                  t('settings.nomenclature.statusFallbackRegional', {
                    source: nomStatus.sourceLocale,
                  })}
                {nomStatus.kind === 'unavailable' && t('settings.nomenclature.statusUnavailable')}
              </div>
            </TabsContent>

            <TabsContent value="theme" className="m-0 grid gap-4">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <h3 id={themeHeadingId} className="text-sm font-semibold text-sand">
                    {t('settings.theme.heading')}
                  </h3>
                  <p className="mt-1 text-xs text-ochre">{t('settings.theme.desc')}</p>
                </div>
                <span className="shrink-0 text-xs text-ochre">
                  {t('settings.theme.count', { count: themes.length })}
                </span>
              </div>
              <div
                className="grid grid-cols-1 gap-2 sm:grid-cols-2"
                role="radiogroup"
                aria-labelledby={themeHeadingId}
                onKeyDown={onRadioGroupKeyDown}
              >
                {themes.map((theme, index) => {
                  const active = themeId === theme.id;
                  return (
                    <div key={theme.id} className="relative flex">
                      <button
                        type="button"
                        role="radio"
                        aria-checked={active}
                        tabIndex={radioTabIndex(active, index, themeChecked)}
                        onClick={() => setThemeId(theme.id)}
                        className={cn(
                          'flex w-full flex-col gap-2 rounded-md border p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          active
                            ? 'border-rust bg-ink text-sand'
                            : 'border-rule-strong bg-ink-surface text-sand hover:bg-ink',
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="min-w-0 truncate text-sm font-medium text-sand">
                            {theme.name}
                          </span>
                          {active && <Check className="size-4 shrink-0 text-rust" />}
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1" aria-hidden="true">
                            {theme.swatches.map((hex, index) => (
                              <span
                                key={`${theme.id}-${index}`}
                                className="size-4 rounded-[2px] border border-rule-strong"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </span>
                          {theme.author && (
                            <span className="truncate text-xs text-ochre">
                              {t('settings.map.byAuthor', { author: theme.author })}
                            </span>
                          )}
                        </div>
                      </button>
                      {theme.isCustom && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`${t('settings.theme.deleteCustom')} — ${theme.name}`}
                          className="absolute right-1 bottom-1"
                          onClick={() => deleteCustomTheme(theme.id)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
              {creating ? (
                <ThemeCreator onDone={() => setCreating(false)} />
              ) : (
                <div>
                  <Button variant="outline" size="sm" onClick={() => setCreating(true)}>
                    <Plus className="size-3.5" />
                    {t('settings.theme.createBtn')}
                  </Button>
                </div>
              )}
            </TabsContent>

            <TabsContent value="fonts" className="m-0">
              <FontsPanel />
            </TabsContent>

            <TabsContent value="labels" className="m-0">
              <LabelsPanel />
            </TabsContent>

            <TabsContent value="map" className="m-0 grid gap-4">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <h3 id={mapHeadingId} className="text-sm font-semibold text-sand">
                    {t('settings.map.heading')}
                  </h3>
                  <p className="mt-1 text-xs text-ochre">{t('settings.map.desc')}</p>
                </div>
                <span className="shrink-0 text-xs text-ochre">
                  {t('settings.map.count', { count: MAP_CATALOG.length })}
                </span>
              </div>
              <div
                className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                role="radiogroup"
                aria-labelledby={mapHeadingId}
                onKeyDown={onRadioGroupKeyDown}
              >
                {MAP_CATALOG.map((entry, index) => {
                  const active = mapId === entry.id;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      tabIndex={radioTabIndex(active, index, mapChecked)}
                      onClick={() => setMapId(entry.id)}
                      className={cn(
                        'flex items-center gap-3 rounded-md border p-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        active
                          ? 'border-rust bg-ink text-sand'
                          : 'border-rule-strong bg-ink-surface text-sand hover:bg-ink',
                      )}
                    >
                      <img
                        src={resolvePublicAssetUrl(entry.preview)}
                        alt=""
                        loading="lazy"
                        className="size-16 shrink-0 rounded-[2px] border border-rule object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-sm font-medium text-sand">
                            {entry.defaultName}
                          </span>
                          {active && <Check className="size-4 shrink-0 text-rust" />}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-ochre">
                          {t('settings.map.byAuthor', { author: entry.author })}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </TabsContent>

            <TabsContent value="icons" className="m-0 grid gap-4">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <h3 id={iconsHeadingId} className="text-sm font-semibold text-sand">
                    {t('settings.icons.heading')}
                  </h3>
                  <p className="mt-1 text-xs text-ochre">{t('settings.icons.desc')}</p>
                </div>
                <span className="shrink-0 text-xs text-ochre">
                  {t('settings.icons.count', { count: iconPacks.length })}
                </span>
              </div>
              {creatingPack ? (
                <IconPackCreator onDone={() => setCreatingPack(false)} />
              ) : (
                <div>
                  <Button variant="outline" size="sm" onClick={() => setCreatingPack(true)}>
                    <Plus className="size-3.5" />
                    {t('settings.icons.createPackBtn')}
                  </Button>
                </div>
              )}
              <div
                className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                role="radiogroup"
                aria-labelledby={iconsHeadingId}
                onKeyDown={onRadioGroupKeyDown}
              >
                {iconPacks.map((pack, index) => {
                  const active = iconPackId === pack.id;
                  return (
                    <div key={pack.id} className="relative flex">
                      <button
                        type="button"
                        role="radio"
                        aria-checked={active}
                        tabIndex={radioTabIndex(active, index, packChecked)}
                        onClick={() => setIconPackId(pack.id)}
                        className={cn(
                          'flex w-full flex-col gap-2.5 rounded-md border p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          active
                            ? 'border-rust bg-ink text-sand'
                            : 'border-rule-strong bg-ink-surface text-sand hover:bg-ink',
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-sand">
                              {pack.name}
                            </div>
                            {pack.author !== null && (
                              <div className="text-xs text-ochre">
                                {t('settings.map.byAuthor', { author: pack.author })}
                              </div>
                            )}
                          </div>
                          {active && <Check className="size-4 shrink-0 text-rust" />}
                        </div>
                        <div
                          className="flex items-center gap-2 rounded-[2px] border border-rule bg-ink-raised px-2.5 py-1.5 text-sand"
                          aria-hidden="true"
                        >
                          {PREVIEW_CATEGORIES.map((category) => (
                            <LocationIcon
                              key={`${pack.id}-${category}`}
                              category={category}
                              size={18}
                              packIdOverride={pack.id}
                            />
                          ))}
                        </div>
                      </button>
                      {pack.isCustom && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`${t('settings.icons.deletePack')} — ${pack.name}`}
                          className="absolute right-1 bottom-1"
                          onClick={() => deleteCustomIconPack(pack.id)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="grid gap-3 border-t border-rule pt-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-sand">
                      {t('settings.icons.perCategoryTitle')}
                    </h3>
                    <p className="mt-1 text-xs text-ochre">{t('settings.icons.perCategoryDesc')}</p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={Object.keys(categoryIconOverrides).length === 0}
                    onClick={resetCategoryIconOverrides}
                  >
                    <RotateCcw className="size-3.5" />
                    {t('settings.icons.resetCategories')}
                  </Button>
                </div>
                <ul className="m-0 grid list-none gap-1.5 p-0">
                  {CATEGORY_ICON_SLOTS.map((slot) => (
                    <CategoryIconRow
                      key={slot}
                      slot={slot}
                      packId={categoryIconOverrides[slot]?.packId}
                      color={categoryIconOverrides[slot]?.color}
                      onChange={(packId) => {
                        const color = categoryIconOverrides[slot]?.color;
                        const colorPart = color === undefined ? {} : { color };
                        if (packId !== null) {
                          setCategoryIconOverride(slot, { packId, key: slot, ...colorPart });
                        } else if (color !== undefined) {
                          setCategoryIconOverride(slot, {
                            packId: ACTIVE_PACK_ID,
                            key: slot,
                            color,
                          });
                        } else {
                          setCategoryIconOverride(slot, null);
                        }
                      }}
                      onColorChange={(color) => {
                        const current = categoryIconOverrides[slot];
                        const packId = current?.packId ?? ACTIVE_PACK_ID;
                        if (color !== undefined) {
                          setCategoryIconOverride(slot, {
                            packId,
                            key: current?.key ?? slot,
                            color,
                          });
                        } else if (packId === ACTIVE_PACK_ID) {
                          setCategoryIconOverride(slot, null);
                        } else {
                          setCategoryIconOverride(slot, { packId, key: current?.key ?? slot });
                        }
                      }}
                    />
                  ))}
                </ul>
              </div>
            </TabsContent>

            <TabsContent value="diplomacy" className="m-0">
              <RacesDiplomacyPanel />
            </TabsContent>

            <TabsContent value="shortcuts" className="m-0 grid gap-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-sand">
                    {t('settings.shortcuts.heading')}
                  </h3>
                  <p className="mt-1 text-xs text-ochre">{t('settings.shortcuts.desc')}</p>
                </div>
                <Button variant="outline" size="sm" onClick={resetAllShortcuts}>
                  <RotateCcw className="size-3.5" />
                  {t('settings.shortcuts.resetAll')}
                </Button>
              </div>

              <div className="flex items-center gap-2 rounded-md border border-rule bg-ink px-3 py-2">
                <Checkbox
                  id="shortcuts-global-enabled"
                  checked={shortcuts.enabled}
                  onCheckedChange={(checked) => setShortcutsEnabled(checked === true)}
                />
                <Label htmlFor="shortcuts-global-enabled" className="cursor-pointer text-sm">
                  {t('settings.shortcuts.enabled')}
                </Label>
              </div>

              <div className="grid gap-2">
                {SHORTCUT_ACTIONS.map((action) => {
                  const current = shortcuts.bindings[action.id];
                  const spec = SHORTCUT_WHITELIST.find((w) => w.id === current);
                  return (
                    <div
                      key={action.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-rule bg-ink-surface px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-sm text-sand">{t(action.labelKey)}</div>
                        {spec?.noteKey && (
                          <div className="text-xs text-ochre">{t(spec.noteKey)}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Select
                          disabled={!shortcuts.enabled}
                          value={current ?? NONE_VALUE}
                          onValueChange={(value) => {
                            setShortcutBinding(action.id, value === NONE_VALUE ? null : value);
                          }}
                        >
                          <SelectTrigger
                            aria-label={t(action.labelKey)}
                            className="h-8 w-40 text-xs"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={NONE_VALUE}>
                              {t('settings.shortcuts.none')}
                            </SelectItem>
                            {SHORTCUT_WHITELIST.map((item) => {
                              const conflictAction = findShortcutConflict(
                                shortcuts.bindings,
                                action.id,
                                item.id,
                              );
                              return (
                                <SelectItem
                                  key={item.id}
                                  value={item.id}
                                  disabled={conflictAction !== null}
                                >
                                  {formatShortcutLabel(item.id, t)}
                                  {conflictAction !== null
                                    ? ` (${t('settings.shortcuts.conflict', {
                                        action: t(
                                          SHORTCUT_ACTIONS.find((a) => a.id === conflictAction)!
                                            .labelKey,
                                        ),
                                      })})`
                                    : ''}
                                </SelectItem>
                              );
                            })}
                          </SelectContent>
                        </Select>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`${t('app.reset')} — ${t(action.labelKey)}`}
                          disabled={!shortcuts.enabled || current === action.defaultShortcut}
                          onClick={() => resetShortcutBinding(action.id)}
                        >
                          <RotateCcw className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}

                <div className="flex items-center justify-between gap-2 rounded-md border border-rule bg-ink px-3 py-2 text-xs text-ochre">
                  <span>{t('settings.shortcuts.action.escape')}</span>
                  <span className="font-medium text-sand">
                    {t('shortcuts.key.escape')} — {t('settings.shortcuts.fixedNote')}
                  </span>
                </div>
              </div>
            </TabsContent>
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
