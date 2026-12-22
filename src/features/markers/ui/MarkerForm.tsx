import { ChevronDown, CircleAlert, Plus, RotateCcw } from 'lucide-react';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { RadioGroup } from 'radix-ui';
import { SHEET_FRAME_CLASS } from '@/components/sheetFrame';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { EntityPicker } from '@/components/ui/EntityPicker';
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
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useMultiplayerStore } from '@/features/multiplayer/state/multiplayerStore';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import {
  cleanStatusName,
  MAX_STATUS_NAME_LENGTH,
} from '@/features/user-annotations/model/annotations';
import { useAnnotationsStore } from '@/features/user-annotations/state/annotationsStore';
import { useI18n, type MessageKey } from '@/i18n';
import type { EntityOption } from '@/lib/entityFilter';
import { MAX_REF_IDS } from '@/lib/legacyRefs';
import { normalizeText } from '@/lib/normalizeText';
import { focusProgrammatically } from '@/lib/programmaticFocus';
import { isImeComposing } from '@/lib/shortcuts/guards';
import { cn } from '@/lib/utils';
import { FONT_CATALOG } from '@/themes/fontCatalog';
import {
  MAX_CATEGORY_NAME_LENGTH,
  cleanCategoryName,
  isBuiltinMarkerCategory,
} from '../model/customCategories';
import { cleanFilterName, hasFilterName } from '../model/customFilters';
import {
  MARKER_CATEGORIES,
  MARKER_DEFAULTS,
  MARKER_ICONS,
  MARKER_ICON_PALETTE,
  MARKER_PALETTE,
  MARKER_SHAPES,
  MARKER_STATUSES,
  MAX_DESCRIPTION_LENGTH,
  MAX_LABEL_SIZE,
  MAX_MARKER_SIZE,
  MAX_NAME_LENGTH,
  MAX_TAGS,
  MAX_TAG_LENGTH,
  MIN_LABEL_SIZE,
  MIN_MARKER_SIZE,
  TRANSPARENT,
  type DraftErrorCode,
  type MarkerIconId,
  type MarkerStatus,
} from '../model/marker';
import { parseColorInput, parseHexColor } from '../model/fieldText';
import { useMarkersStore } from '../state/markersStore';
import { cancelDraft } from './cancelDraft';
import { DiscardDraftDialog } from './DiscardDraftDialog';
import { DraftConflictDialog } from './DraftConflictDialog';
import { rememberFormField } from './formFocus';
import { HiddenByFiltersNote } from './HiddenByFiltersNote';
import { MarkerIcon } from './MarkerIcon';
import {
  categoryKey,
  categoryLabel,
  colorKey,
  iconKey,
  shapeKey,
  statusLabel,
} from './markerLabels';
import { ShapeGlyph } from './ShapeGlyph';
import { swatchStyle } from './swatchStyle';

type ColorField = 'color' | 'iconColor';

const COLOR_FIELDS: readonly ColorField[] = ['color', 'iconColor'];
type FieldTexts = Record<ColorField, string | null>;
type FieldShown = Record<ColorField, boolean>;

const NO_TEXTS: FieldTexts = { color: null, iconColor: null };
const NO_ERRORS: FieldShown = { color: false, iconColor: false };

const COLOR_INPUT_CLASS =
  'border-rule-strong h-8 w-10 shrink-0 cursor-pointer rounded-[2px] border bg-ink p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-ring';

const NAME_ERRORS: readonly DraftErrorCode[] = ['nameRequired', 'nameTooLong'];

const NO_IDS: readonly string[] = [];
const GLOBAL_VALUE = '__global__';
const LABEL_POSITIONS = ['top', 'bottom', 'hidden'] as const;
const LABEL_SIZES = Array.from(
  { length: MAX_LABEL_SIZE - MIN_LABEL_SIZE + 1 },
  (_, index) => MIN_LABEL_SIZE + index,
);

function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} className="mt-1.5 flex items-start gap-1.5 text-[13px] text-sand">
      <CircleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-rust" />
      <span>{children}</span>
    </p>
  );
}

function Field({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('grid gap-1.5', className)}>{children}</div>;
}

function ColorPalette({
  labelId,
  palette,
  value,
  onSelect,
}: {
  labelId: string;
  palette: readonly string[];
  value: string;
  onSelect(color: string): void;
}) {
  const { t } = useI18n();
  return (
    <RadioGroup.Root
      aria-labelledby={labelId}
      value={palette.includes(value) ? value : ''}
      onValueChange={onSelect}
      className="flex flex-wrap gap-2"
    >
      {palette.map((color) => {
        const key = colorKey(color);
        return (
          <RadioGroup.Item
            key={color}
            value={color}
            aria-label={key ? t(key) : color}
            title={key ? t(key) : color}
            style={swatchStyle(color)}
            className="size-6 rounded-[2px] border border-ochre outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sand data-[state=checked]:ring-2 data-[state=checked]:ring-rust data-[state=checked]:ring-offset-2 data-[state=checked]:ring-offset-ink-raised"
          />
        );
      })}
    </RadioGroup.Root>
  );
}

export function MarkerForm() {
  const sheet = useMarkersStore((s) => s.sheet);
  const draftError = useMarkersStore((s) => s.draftError);
  const customFilters = useMarkersStore((s) => s.customFilters);
  const updateDraft = useMarkersStore((s) => s.updateDraft);
  const addCustomFilter = useMarkersStore((s) => s.addCustomFilter);
  const customCategories = useMarkersStore((s) => s.customCategories);
  const addCustomCategory = useMarkersStore((s) => s.addCustomCategory);
  const customStatuses = useAnnotationsStore((s) => s.customStatuses);
  const addCustomStatus = useAnnotationsStore((s) => s.addCustomStatus);
  const labelDefaults = useSettingsStore((s) => s.markerLabelDefaults);
  const players = useMultiplayerStore((s) => s.players);
  const factions = useMultiplayerStore((s) => s.factions);
  const { t, locale } = useI18n();
  const [texts, setTexts] = useState<FieldTexts>(NO_TEXTS);
  const [shown, setShown] = useState<FieldShown>(NO_ERRORS);
  const [newFilter, setNewFilter] = useState('');
  const [newStatus, setNewStatus] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [labelOpen, setLabelOpen] = useState(false);
  const [labelColorText, setLabelColorText] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const uid = useId();
  const playerOptions = useMemo<EntityOption[]>(
    () => Object.values(players).map((player) => ({ id: player.id, label: player.name })),
    [players],
  );
  const factionOptions = useMemo<EntityOption[]>(
    () =>
      Object.values(factions).map((faction) => ({
        id: faction.id,
        label: faction.name,
        color: faction.color,
      })),
    [factions],
  );

  useEffect(() => {
    if (nameRef.current) focusProgrammatically(nameRef.current);
  }, []);

  if (sheet.kind !== 'create' && sheet.kind !== 'edit') return null;
  const { draft } = sheet;
  const editing = sheet.kind === 'edit';
  const markerId = sheet.kind === 'edit' ? sheet.id : null;
  const title = t(editing ? 'markers.editTitle' : 'markers.newTitle');

  const ids = {
    name: `${uid}-name`,
    nameError: `${uid}-name-error`,
    description: `${uid}-description`,
    category: `${uid}-category`,
    status: `${uid}-status`,
    shape: `${uid}-shape`,
    color: `${uid}-color`,
    hex: `${uid}-hex`,
    hexError: `${uid}-hex-error`,
    icon: `${uid}-icon`,
    iconColor: `${uid}-icon-color`,
    iconHex: `${uid}-icon-hex`,
    iconHexError: `${uid}-icon-hex-error`,
    tags: `${uid}-tags`,
    labelPanel: `${uid}-label-panel`,
    labelPosition: `${uid}-label-position`,
    labelSize: `${uid}-label-size`,
    labelColor: `${uid}-label-color`,
    labelFont: `${uid}-label-font`,
    ownerPlayer: `${uid}-owner-player`,
    ownerPlayerInput: `${uid}-owner-player-input`,
    ownerFaction: `${uid}-owner-faction`,
    ownerFactionInput: `${uid}-owner-faction-input`,
  };
  const fieldIds: Record<ColorField, string> = { color: ids.hex, iconColor: ids.iconHex };

  const nameError =
    draftError !== null && NAME_ERRORS.includes(draftError)
      ? t(`markers.error.${draftError}` as MessageKey, { max: MAX_NAME_LENGTH })
      : null;
  const otherError =
    draftError !== null && !NAME_ERRORS.includes(draftError)
      ? t(`markers.error.${draftError}` as MessageKey, { max: MAX_DESCRIPTION_LENGTH })
      : null;

  const applyField = (key: ColorField, text: string): boolean => {
    const color = parseColorInput(text);
    if (color === null) return false;
    updateDraft({ [key]: color });
    return true;
  };

  const setText = (key: ColorField, text: string | null) =>
    setTexts((current) => ({ ...current, [key]: text }));
  const setShownFor = (key: ColorField, value: boolean) =>
    setShown((current) => ({ ...current, [key]: value }));

  const onFieldChange = (key: ColorField, text: string) => {
    setText(key, text);
    if (applyField(key, text)) setShownFor(key, false);
  };

  const onFieldBlur = (key: ColorField) => {
    const text = texts[key];
    if (text === null) return;
    if (applyField(key, text)) {
      setText(key, null);
      setShownFor(key, false);
    } else {
      setShownFor(key, true);
    }
  };

  const displayed = (key: ColorField): string => texts[key] ?? draft[key];

  const selectPaletteColor = (key: ColorField, color: string) => {
    updateDraft({ [key]: color });
    setText(key, null);
    setShownFor(key, false);
  };

  const commitFields = (): ColorField[] =>
    COLOR_FIELDS.filter((key) => {
      const text = texts[key];
      return text !== null && !applyField(key, text);
    });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const invalid = commitFields();
    if (invalid.length > 0) {
      setShown({ color: invalid.includes('color'), iconColor: invalid.includes('iconColor') });
      const field = document.getElementById(fieldIds[invalid[0]!]);
      if (field) focusProgrammatically(field, { scroll: true });
      return;
    }
    setTexts(NO_TEXTS);
    setShown(NO_ERRORS);
    const saved = useMarkersStore.getState().saveDraft();
    if (saved) return;
    const error = useMarkersStore.getState().draftError;
    if (error !== null && NAME_ERRORS.includes(error) && nameRef.current) {
      focusProgrammatically(nameRef.current, { scroll: true });
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (isImeComposing(event)) return;
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    cancelDraft();
  };

  const hexInvalid = (key: ColorField) =>
    shown[key] && texts[key] !== null && parseColorInput(texts[key]) === null;

  const toggleTag = (name: string, checked: boolean) => {
    updateDraft({
      tags: checked ? [...draft.tags, name] : draft.tags.filter((tag) => tag !== name),
    });
  };

  const submitNewFilter = () => {
    const name = cleanFilterName(newFilter);
    if (name === null || draft.tags.length >= MAX_TAGS) return;
    const known = useMarkersStore
      .getState()
      .customFilters.find((existing) => normalizeText(existing) === normalizeText(name));
    if (known === undefined && !addCustomFilter(name)) return;
    const target = known ?? name;
    if (!hasFilterName(draft.tags, target)) updateDraft({ tags: [...draft.tags, target] });
    setNewFilter('');
  };

  const onNewFilterKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isImeComposing(event) || event.key !== 'Enter') return;
    event.preventDefault();
    submitNewFilter();
  };

  const categoryIds: string[] = [
    ...MARKER_CATEGORIES.map(({ id }) => id),
    ...customCategories.filter((name) => !isBuiltinMarkerCategory(name)),
  ];
  if (!categoryIds.includes(draft.category)) categoryIds.push(draft.category);

  const submitNewCategory = () => {
    const key = normalizeText(newCategory);
    const builtin = MARKER_CATEGORIES.find(({ id }) => normalizeText(t(categoryKey(id))) === key);
    if (builtin) {
      updateDraft({ category: builtin.id });
      setNewCategory('');
      return;
    }
    const name = cleanCategoryName(newCategory);
    if (name === null) return;
    const known = useMarkersStore
      .getState()
      .customCategories.find((existing) => normalizeText(existing) === normalizeText(name));
    if (known === undefined && !addCustomCategory(name)) return;
    updateDraft({ category: known ?? name });
    setNewCategory('');
  };

  const onNewCategoryKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isImeComposing(event) || event.key !== 'Enter') return;
    event.preventDefault();
    submitNewCategory();
  };

  const statusIds = [
    ...MARKER_STATUSES.map(({ id }) => id),
    ...customStatuses.filter((name) => !MARKER_STATUSES.some(({ id }) => id === name)),
  ];
  if (!statusIds.includes(draft.status)) statusIds.push(draft.status);

  const submitNewStatus = () => {
    const name = cleanStatusName(newStatus);
    if (name === null) return;
    const known = useAnnotationsStore
      .getState()
      .customStatuses.find((existing) => normalizeText(existing) === normalizeText(name));
    if (known === undefined && !addCustomStatus(name)) return;
    updateDraft({ status: known ?? name });
    setNewStatus('');
  };

  const onNewStatusKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isImeComposing(event) || event.key !== 'Enter') return;
    event.preventDefault();
    submitNewStatus();
  };

  const tagOptions = [
    ...customFilters,
    ...draft.tags.filter((tag) => !customFilters.includes(tag)),
  ];
  const tagsFull = draft.tags.length >= MAX_TAGS;

  const hexField = (
    key: ColorField,
    id: string,
    errorId: string,
    label: string,
    pickerLabel: string,
    name?: string,
  ) => {
    const invalid = hexInvalid(key);
    const current = draft[key];
    return (
      <>
        {name === undefined && (
          <Label htmlFor={id} className="mt-2">
            {label}
          </Label>
        )}
        <div className={cn('flex items-center gap-2', name !== undefined && 'mt-2')}>
          <input
            type="color"
            aria-label={pickerLabel}
            title={pickerLabel}
            value={parseHexColor(current) ?? MARKER_DEFAULTS[key]}
            onChange={(event) => selectPaletteColor(key, event.target.value.toLowerCase())}
            className={cn(COLOR_INPUT_CLASS, current === TRANSPARENT && 'opacity-50')}
          />
          <Input
            id={id}
            autoComplete="off"
            spellCheck={false}
            placeholder={name === undefined ? undefined : label}
            aria-label={name}
            className="tabular-nums"
            value={displayed(key)}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? errorId : undefined}
            onChange={(event) => onFieldChange(key, event.target.value)}
            onBlur={() => onFieldBlur(key)}
          />
        </div>
        {invalid && <FieldError id={errorId}>{t('markers.error.colorInvalid')}</FieldError>}
      </>
    );
  };

  const onLabelColorChange = (text: string) => {
    setLabelColorText(text);
    const color = parseHexColor(text);
    if (color !== null) updateDraft({ labelColor: color });
  };

  const onLabelColorBlur = () => {
    if (labelColorText === null) return;
    const color = parseHexColor(labelColorText);
    if (color !== null) updateDraft({ labelColor: color });
    setLabelColorText(null);
  };

  return (
    <>
      <form
        data-slot="marker-sheet"
        aria-label={title}
        noValidate
        onSubmit={submit}
        onKeyDown={onKeyDown}
        onFocus={(event) => rememberFormField(event.target)}
        className={SHEET_FRAME_CLASS}
      >
        <div className="border-b border-rule px-4 py-3">
          <h2 className="text-base font-semibold text-sand">{title}</h2>
        </div>
        {markerId !== null && <HiddenByFiltersNote id={markerId} />}

        <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-4 py-4">
          <Field>
            <Label htmlFor={ids.name}>{t('markers.field.name')}</Label>
            <Input
              ref={nameRef}
              id={ids.name}
              autoComplete="off"
              aria-required="true"
              aria-invalid={nameError ? true : undefined}
              aria-describedby={nameError ? ids.nameError : undefined}
              value={draft.name}
              onChange={(event) => updateDraft({ name: event.target.value })}
            />
            {nameError && <FieldError id={ids.nameError}>{nameError}</FieldError>}
          </Field>

          <Field>
            <Label htmlFor={ids.description}>{t('markers.field.description')}</Label>
            <Textarea
              id={ids.description}
              value={draft.description}
              onChange={(event) => updateDraft({ description: event.target.value })}
            />
          </Field>

          <div className="grid grid-cols-2 items-start gap-3">
            <Field>
              <Label htmlFor={ids.category}>{t('markers.field.category')}</Label>
              <Select
                value={draft.category}
                onValueChange={(id) => {
                  if (categoryIds.includes(id)) updateDraft({ category: id });
                }}
              >
                <SelectTrigger id={ids.category}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categoryIds.map((id) => (
                    <SelectItem key={id} value={id}>
                      {categoryLabel(id, t)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="flex items-center gap-1">
                <Input
                  autoComplete="off"
                  maxLength={MAX_CATEGORY_NAME_LENGTH}
                  placeholder={t('markers.customCategoryPlaceholder')}
                  aria-label={t('markers.customCategoryPlaceholder')}
                  value={newCategory}
                  onChange={(event) => setNewCategory(event.target.value)}
                  onKeyDown={onNewCategoryKeyDown}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={t('markers.customCategoryAdd')}
                  title={t('markers.customCategoryAdd')}
                  disabled={cleanCategoryName(newCategory) === null}
                  onClick={submitNewCategory}
                >
                  <Plus />
                </Button>
              </div>
            </Field>
            <Field>
              <Label htmlFor={ids.status}>{t('markers.field.status')}</Label>
              <Select
                value={draft.status}
                onValueChange={(id) => updateDraft({ status: id as MarkerStatus })}
              >
                <SelectTrigger id={ids.status}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statusIds.map((id) => (
                    <SelectItem key={id} value={id}>
                      {statusLabel(id, t)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="flex items-center gap-1">
                <Input
                  autoComplete="off"
                  maxLength={MAX_STATUS_NAME_LENGTH}
                  placeholder={t('markers.customStatusPlaceholder')}
                  aria-label={t('markers.customStatusPlaceholder')}
                  value={newStatus}
                  onChange={(event) => setNewStatus(event.target.value)}
                  onKeyDown={onNewStatusKeyDown}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={t('markers.customStatusAdd')}
                  title={t('markers.customStatusAdd')}
                  disabled={cleanStatusName(newStatus) === null}
                  onClick={submitNewStatus}
                >
                  <Plus />
                </Button>
              </div>
            </Field>
          </div>

          <Field>
            <Label id={ids.ownerPlayer} htmlFor={ids.ownerPlayerInput}>
              {t('markers.field.ownerPlayer')}
            </Label>
            <EntityPicker
              id={ids.ownerPlayerInput}
              ariaLabelledBy={ids.ownerPlayer}
              maxSelected={MAX_REF_IDS}
              options={playerOptions}
              selectedIds={draft.ownerPlayerIds ?? NO_IDS}
              locale={locale}
              placeholder={t('ownerPicker.addPlayer')}
              emptyRegistryText={t('markers.field.ownerNone')}
              noResultsText={t('ownerPicker.noPlayerMatch')}
              allSelectedText={t('ownerPicker.allPlayersSelected')}
              clearLabel={t('ownerPicker.clearSearch')}
              removeAriaLabel={(name) => t('ownerPicker.remove', { name })}
              listboxLabel={t('ownerPicker.playersListAria')}
              onAdd={(id) => updateDraft({ ownerPlayerIds: [...(draft.ownerPlayerIds ?? []), id] })}
              onRemove={(id) => {
                const next = (draft.ownerPlayerIds ?? []).filter((x) => x !== id);
                updateDraft({ ownerPlayerIds: next.length > 0 ? next : undefined });
              }}
            />
          </Field>
          <Field>
            <Label id={ids.ownerFaction} htmlFor={ids.ownerFactionInput}>
              {t('markers.field.ownerFaction')}
            </Label>
            <EntityPicker
              id={ids.ownerFactionInput}
              ariaLabelledBy={ids.ownerFaction}
              maxSelected={MAX_REF_IDS}
              options={factionOptions}
              selectedIds={draft.factionIds ?? NO_IDS}
              locale={locale}
              placeholder={t('ownerPicker.addFaction')}
              emptyRegistryText={t('markers.field.ownerNone')}
              noResultsText={t('ownerPicker.noFactionMatch')}
              allSelectedText={t('ownerPicker.allFactionsSelected')}
              clearLabel={t('ownerPicker.clearSearch')}
              removeAriaLabel={(name) => t('ownerPicker.remove', { name })}
              listboxLabel={t('ownerPicker.factionsListAria')}
              onAdd={(id) => updateDraft({ factionIds: [...(draft.factionIds ?? []), id] })}
              onRemove={(id) => {
                const next = (draft.factionIds ?? []).filter((x) => x !== id);
                updateDraft({ factionIds: next.length > 0 ? next : undefined });
              }}
            />
          </Field>
          <Field>
            <span id={ids.shape} className="text-[13px] leading-none font-medium text-ochre">
              {t('markers.field.shape')}
            </span>
            <ToggleGroup
              type="single"
              variant="outline"
              aria-labelledby={ids.shape}
              value={draft.shape}
              onValueChange={(value) => {
                const shape = MARKER_SHAPES.find((candidate) => candidate === value);
                if (shape) updateDraft({ shape });
              }}
            >
              {MARKER_SHAPES.map((shape) => (
                <ToggleGroupItem
                  key={shape}
                  value={shape}
                  aria-label={t(shapeKey(shape))}
                  className="size-9"
                >
                  <ShapeGlyph shape={shape} color={draft.color} size={18} />
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </Field>

          <Field>
            <span id={ids.color} className="text-[13px] leading-none font-medium text-ochre">
              {t('markers.field.color')}
            </span>
            <ColorPalette
              labelId={ids.color}
              palette={MARKER_PALETTE}
              value={draft.color}
              onSelect={(color) => selectPaletteColor('color', color)}
            />
            {hexField(
              'color',
              ids.hex,
              ids.hexError,
              t('markers.field.colorHex'),
              `${t('markers.field.color')} — ${t('markers.field.colorPicker')}`,
            )}
          </Field>

          <Field>
            <span id={ids.icon} className="text-[13px] leading-none font-medium text-ochre">
              {t('markers.field.icon')}
            </span>
            <RadioGroup.Root
              aria-labelledby={ids.icon}
              value={draft.icon}
              onValueChange={(value) => {
                const icon = MARKER_ICONS.find((candidate) => candidate === value);
                if (icon) updateDraft({ icon });
              }}
              className="flex flex-wrap gap-1.5"
            >
              {MARKER_ICONS.map((icon: MarkerIconId) => {
                const label = icon === 'none' ? t('markers.field.iconNone') : t(iconKey(icon));
                return (
                  <RadioGroup.Item
                    key={icon}
                    value={icon}
                    aria-label={label}
                    title={label}
                    className={cn(
                      'flex h-8 items-center justify-center rounded-[2px] border border-rule text-sand outline-none hover:bg-rule focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sand data-[state=checked]:border-rust data-[state=checked]:bg-ink',
                      icon === 'none' ? 'px-2 text-[13px]' : 'w-8',
                    )}
                  >
                    {icon === 'none' ? (
                      label
                    ) : (
                      <MarkerIcon icon={icon} color="var(--sand)" size={18} tintImage={false} />
                    )}
                  </RadioGroup.Item>
                );
              })}
            </RadioGroup.Root>
          </Field>

          <Field>
            <span id={ids.iconColor} className="text-[13px] leading-none font-medium text-ochre">
              {t('markers.field.iconColor')}
            </span>
            <ColorPalette
              labelId={ids.iconColor}
              palette={MARKER_ICON_PALETTE}
              value={draft.iconColor}
              onSelect={(color) => selectPaletteColor('iconColor', color)}
            />
            {hexField(
              'iconColor',
              ids.iconHex,
              ids.iconHexError,
              t('markers.field.colorHex'),
              `${t('markers.field.iconColor')} — ${t('markers.field.colorPicker')}`,
              `${t('markers.field.iconColor')} — ${t('markers.field.colorHex')}`,
            )}
          </Field>

          <Field>
            <div className="flex items-baseline justify-between">
              <span id={`${uid}-size`} className="text-[13px] leading-none font-medium text-ochre">
                {t('markers.field.size')}
              </span>
              <span className="text-sm text-sand">{draft.size} px</span>
            </div>
            <Slider
              aria-labelledby={`${uid}-size`}
              min={MIN_MARKER_SIZE}
              max={MAX_MARKER_SIZE}
              step={1}
              valueText={(size) => `${size} px`}
              value={[draft.size]}
              onValueChange={([size]) => size !== undefined && updateDraft({ size })}
            />
          </Field>

          <Field>
            <span id={ids.tags} className="text-[13px] leading-none font-medium text-ochre">
              {t('markers.field.tags')}
            </span>
            <div role="group" aria-labelledby={ids.tags} className="grid gap-1">
              {tagOptions.length === 0 && (
                <p className="m-0 text-[13px] text-ochre">{t('markers.customFilterEmpty')}</p>
              )}
              {tagOptions.map((name) => {
                const checked = draft.tags.includes(name);
                const id = `${uid}-tag-${name}`;
                return (
                  <div key={name} className="flex min-h-7 items-center gap-2">
                    <Checkbox
                      id={id}
                      checked={checked}
                      disabled={!checked && tagsFull}
                      onCheckedChange={(value) => toggleTag(name, value === true)}
                    />
                    <Label
                      htmlFor={id}
                      className="flex-1 cursor-pointer py-1 text-sm font-normal break-words text-sand"
                    >
                      {name}
                    </Label>
                  </div>
                );
              })}
              <div className="mt-1 flex items-center gap-1">
                <Input
                  autoComplete="off"
                  maxLength={MAX_TAG_LENGTH}
                  placeholder={t('markers.customFilterPlaceholder')}
                  aria-label={t('markers.customFilterPlaceholder')}
                  value={newFilter}
                  disabled={tagsFull}
                  onChange={(event) => setNewFilter(event.target.value)}
                  onKeyDown={onNewFilterKeyDown}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={t('markers.customFilterAdd')}
                  title={t('markers.customFilterAdd')}
                  disabled={cleanFilterName(newFilter) === null || tagsFull}
                  onClick={submitNewFilter}
                >
                  <Plus />
                </Button>
              </div>
            </div>
          </Field>

          <Field>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-expanded={labelOpen}
              aria-controls={ids.labelPanel}
              className="justify-between px-2"
              onClick={() => setLabelOpen((value) => !value)}
            >
              {t('markers.labelStyle.section')}
              <ChevronDown aria-hidden="true" className={cn(!labelOpen && '-rotate-90')} />
            </Button>
            <div id={ids.labelPanel} hidden={!labelOpen} className="grid gap-3 px-2">
              <Field>
                <Label htmlFor={ids.labelPosition}>{t('markers.labelStyle.position')}</Label>
                <Select
                  value={draft.labelPosition ?? GLOBAL_VALUE}
                  onValueChange={(value) =>
                    updateDraft({
                      labelPosition: LABEL_POSITIONS.find((position) => position === value),
                    })
                  }
                >
                  <SelectTrigger id={ids.labelPosition}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={GLOBAL_VALUE}>
                      {t('markers.labelStyle.useGlobal')}
                    </SelectItem>
                    {LABEL_POSITIONS.map((position) => (
                      <SelectItem key={position} value={position}>
                        {t(`markers.labelStyle.${position}` as MessageKey)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <Label htmlFor={ids.labelSize}>{t('markers.labelStyle.size')}</Label>
                <Select
                  value={draft.labelSize === undefined ? GLOBAL_VALUE : String(draft.labelSize)}
                  onValueChange={(value) =>
                    updateDraft({ labelSize: value === GLOBAL_VALUE ? undefined : Number(value) })
                  }
                >
                  <SelectTrigger id={ids.labelSize}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={GLOBAL_VALUE}>
                      {t('markers.labelStyle.useGlobal')}
                    </SelectItem>
                    {LABEL_SIZES.map((size) => (
                      <SelectItem key={size} value={String(size)}>
                        {size} px
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <Label htmlFor={ids.labelColor}>{t('markers.labelStyle.color')}</Label>
                <div className="flex items-center gap-2">
                  <input
                    id={ids.labelColor}
                    type="color"
                    value={draft.labelColor ?? labelDefaults.color}
                    onChange={(event) => {
                      setLabelColorText(null);
                      updateDraft({ labelColor: event.target.value.toLowerCase() });
                    }}
                    className={cn(
                      COLOR_INPUT_CLASS,
                      draft.labelColor === undefined && 'opacity-50',
                    )}
                  />
                  <Input
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={7}
                    aria-label={`${t('markers.labelStyle.color')} — ${t('markers.field.colorHex')}`}
                    placeholder={t('markers.labelStyle.useGlobal')}
                    className="min-w-0 flex-1 tabular-nums"
                    value={labelColorText ?? draft.labelColor ?? ''}
                    onChange={(event) => onLabelColorChange(event.target.value)}
                    onBlur={onLabelColorBlur}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={t('markers.labelStyle.useGlobal')}
                    title={t('markers.labelStyle.useGlobal')}
                    disabled={draft.labelColor === undefined}
                    onClick={() => {
                      setLabelColorText(null);
                      updateDraft({ labelColor: undefined });
                    }}
                  >
                    <RotateCcw />
                  </Button>
                </div>
              </Field>
              <Field>
                <Label htmlFor={ids.labelFont}>{t('markers.labelStyle.font')}</Label>
                <Select
                  value={draft.labelFont ?? GLOBAL_VALUE}
                  onValueChange={(value) =>
                    updateDraft({ labelFont: FONT_CATALOG.find((font) => font.id === value)?.id })
                  }
                >
                  <SelectTrigger id={ids.labelFont}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={GLOBAL_VALUE}>
                      {t('markers.labelStyle.useGlobal')}
                    </SelectItem>
                    {FONT_CATALOG.map((font) => (
                      <SelectItem key={font.id} value={font.id}>
                        {font.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
          </Field>

          {otherError && (
            <p role="alert" className="flex items-start gap-1.5 text-[13px] text-sand">
              <CircleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-rust" />
              <span>{otherError}</span>
            </p>
          )}
        </div>

        <div data-form-footer className="flex justify-end gap-2 border-t border-rule px-4 py-3">
          <Button type="button" variant="outline" onClick={cancelDraft}>
            {t('app.cancel')}
          </Button>
          <Button type="submit">{t('app.save')}</Button>
        </div>
      </form>
      <DraftConflictDialog name={sheet.kind === 'edit' ? sheet.original.name : ''} />
      <DiscardDraftDialog />
    </>
  );
}
