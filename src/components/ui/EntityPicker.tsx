import { Plus, X } from 'lucide-react';
import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
} from 'react';
import { Input } from '@/components/ui/input';
import { filterEntityOptions, type EntityOption } from '@/lib/entityFilter';
import { isImeComposing } from '@/lib/shortcuts/guards';
import { cn } from '@/lib/utils';

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
// max-h-48 (192 px) + marge et bordures du menu.
const POPUP_SPACE = 204;

function scrollableAncestor(element: HTMLElement): HTMLElement | null {
  for (let node = element.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === 'auto' || overflowY === 'scroll') return node;
  }
  return null;
}

type PendingFocus = { kind: 'input' } | { kind: 'remove'; id: string };

export type EntityPickerProps = {
  id?: string;
  ariaLabelledBy?: string;
  options: readonly EntityOption[];
  selectedIds: readonly string[];
  locale: string;
  placeholder: string;
  emptyRegistryText: string;
  noResultsText: string;
  allSelectedText: string;
  clearLabel: string;
  removeAriaLabel: (name: string) => string;
  listboxLabel: string;
  maxSelected?: number;
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
};

function Swatch({ color }: { color: string | undefined }) {
  if (color === undefined || !HEX_COLOR.test(color)) return null;
  return (
    <span
      aria-hidden="true"
      className="size-2.5 shrink-0 rounded-full border border-rule-strong"
      style={{ backgroundColor: color }}
    />
  );
}

export function EntityPicker({
  id,
  ariaLabelledBy,
  options,
  selectedIds,
  locale,
  placeholder,
  emptyRegistryText,
  noResultsText,
  allSelectedText,
  clearLabel,
  removeAriaLabel,
  listboxLabel,
  maxSelected,
  onAdd,
  onRemove,
}: EntityPickerProps) {
  const uid = useId();
  const listboxId = `${uid}-listbox`;
  const optionId = (index: number) => `${uid}-option-${index}`;
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<PendingFocus | null>(null);
  const suppressOpen = useRef(false);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const filtered = useMemo(
    () => filterEntityOptions(options, selectedSet, query, locale),
    [options, selectedSet, query, locale],
  );
  const selectedOptions = useMemo(() => {
    const byId = new Map(options.map((option) => [option.id, option]));
    return selectedIds.flatMap((selectedId) => {
      const option = byId.get(selectedId);
      return option ? [option] : [];
    });
  }, [options, selectedIds]);
  const availableCount = options.filter((option) => !selectedSet.has(option.id)).length;
  const safeIndex = filtered.length === 0 ? -1 : Math.min(activeIndex, filtered.length - 1);
  const activeOption = safeIndex >= 0 ? filtered[safeIndex] : undefined;
  const atMax = maxSelected !== undefined && selectedIds.length >= maxSelected;
  const expanded = open && availableCount > 0 && !atMax;

  useEffect(() => {
    const pending = pendingFocus.current;
    if (pending === null) return;
    pendingFocus.current = null;
    const root = rootRef.current;
    const removeButton =
      pending.kind === 'remove'
        ? root?.querySelector<HTMLElement>(`[data-entity-remove="${CSS.escape(pending.id)}"]`)
        : null;
    const target = removeButton ?? inputRef.current ?? root?.querySelector<HTMLElement>('button');
    target?.focus();
    suppressOpen.current = false;
  });

  useEffect(() => {
    if (!expanded) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && containerRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [expanded]);

  useLayoutEffect(() => {
    const popup = popupRef.current;
    const container = containerRef.current;
    if (!expanded || !popup || !container) return;
    const rect = container.getBoundingClientRect();
    let top = 0;
    let bottom = window.innerHeight;
    const scroller = scrollableAncestor(container);
    if (scroller) {
      const bounds = scroller.getBoundingClientRect();
      top = Math.max(top, bounds.top);
      bottom = Math.min(bottom, bounds.bottom);
    }
    const below = bottom - rect.bottom;
    const above = rect.top - top;
    popup.dataset.placement = below < POPUP_SPACE && above > below ? 'above' : 'below';
  }, [expanded, filtered.length]);

  useEffect(() => {
    const popup = popupRef.current;
    if (!expanded || safeIndex < 0 || !popup) return;
    // Défilement limité au menu : scrollIntoView ferait aussi sauter le panneau parent.
    const option = document.getElementById(`${uid}-option-${safeIndex}`);
    if (!option) return;
    const optionTop = option.offsetTop;
    const optionBottom = optionTop + option.offsetHeight;
    if (optionTop < popup.scrollTop) popup.scrollTop = optionTop;
    else if (optionBottom > popup.scrollTop + popup.clientHeight) {
      popup.scrollTop = optionBottom - popup.clientHeight;
    }
  }, [expanded, safeIndex, uid]);

  if (options.length === 0) {
    return <p className="m-0 text-[13px] text-ochre">{emptyRegistryText}</p>;
  }

  const add = (option: EntityOption) => {
    if (selectedSet.has(option.id) || atMax) return;
    const lastOne =
      availableCount <= 1 || (maxSelected !== undefined && selectedIds.length + 1 >= maxSelected);
    pendingFocus.current = lastOne ? { kind: 'remove', id: option.id } : { kind: 'input' };
    onAdd(option.id);
    setQuery('');
    setActiveIndex(0);
    if (lastOne) setOpen(false);
  };

  const remove = (option: EntityOption) => {
    if (!selectedSet.has(option.id)) return;
    const index = selectedOptions.findIndex((candidate) => candidate.id === option.id);
    const neighbour = selectedOptions[index + 1] ?? selectedOptions[index - 1];
    pendingFocus.current = neighbour ? { kind: 'remove', id: neighbour.id } : { kind: 'input' };
    suppressOpen.current = neighbour === undefined;
    onRemove(option.id);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isImeComposing(event)) return;
    const last = filtered.length - 1;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        const down = event.key === 'ArrowDown';
        if (!open) {
          setOpen(true);
          setActiveIndex(down ? 0 : Math.max(last, 0));
          return;
        }
        if (last < 0) return;
        if (down) setActiveIndex(safeIndex >= last ? 0 : safeIndex + 1);
        else setActiveIndex(safeIndex <= 0 ? last : safeIndex - 1);
        return;
      }
      case 'Home':
      case 'End':
        if (!open || last < 0) return;
        event.preventDefault();
        setActiveIndex(event.key === 'Home' ? 0 : last);
        return;
      case 'Enter':
        // Jamais de soumission du formulaire parent depuis ce champ.
        event.preventDefault();
        if (!open) {
          setOpen(true);
          return;
        }
        if (activeOption) add(activeOption);
        return;
      case 'Escape':
        if (!open) return;
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        return;
    }
  };

  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget;
    if (next instanceof Node && containerRef.current?.contains(next)) return;
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="grid min-w-0 gap-1.5">
      {selectedOptions.length > 0 && (
        <ul
          aria-labelledby={ariaLabelledBy}
          className="m-0 flex min-w-0 list-none flex-wrap gap-1.5 p-0"
        >
          {selectedOptions.map((option) => (
            <li
              key={option.id}
              className="inline-flex min-h-6 min-w-0 max-w-full items-center gap-1.5 rounded-[2px] border border-rust bg-ink pr-1 pl-2 text-[13px] text-sand"
            >
              <Swatch color={option.color} />
              <span className="min-w-0 truncate">{option.label}</span>
              <button
                type="button"
                data-entity-remove={option.id}
                aria-label={removeAriaLabel(option.label)}
                title={removeAriaLabel(option.label)}
                onClick={() => remove(option)}
                className="inline-flex size-6 shrink-0 items-center justify-center rounded-[2px] text-ochre outline-none hover:bg-rule hover:text-sand focus-visible:ring-2 focus-visible:ring-ring md:size-5"
              >
                <X aria-hidden="true" className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {availableCount === 0 || atMax ? (
        <div className="relative">
          <Plus
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-ochre opacity-50"
          />
          <Input
            id={id}
            disabled
            aria-labelledby={ariaLabelledBy}
            placeholder={allSelectedText}
            className="pl-7"
          />
        </div>
      ) : (
        <div ref={containerRef} className="relative" onBlur={onBlur}>
          <Plus
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-ochre"
          />
          <Input
            ref={inputRef}
            id={id}
            type="text"
            role="combobox"
            aria-labelledby={ariaLabelledBy}
            aria-expanded={expanded}
            aria-controls={expanded ? listboxId : undefined}
            aria-autocomplete="list"
            aria-activedescendant={expanded && activeOption ? optionId(safeIndex) : undefined}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="done"
            placeholder={placeholder}
            value={query}
            className={cn('pl-7', query !== '' && 'pr-8')}
            onFocus={() => {
              if (suppressOpen.current) suppressOpen.current = false;
              else setOpen(true);
            }}
            onClick={() => setOpen(true)}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
              setOpen(true);
            }}
            onKeyDown={onKeyDown}
          />
          {query !== '' && (
            <button
              type="button"
              aria-label={clearLabel}
              title={clearLabel}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setQuery('');
                setActiveIndex(0);
                inputRef.current?.focus();
              }}
              className="absolute top-1/2 right-1 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-[2px] text-ochre outline-none hover:bg-rule hover:text-sand focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X aria-hidden="true" className="size-3.5" />
            </button>
          )}
          {expanded && (
            <div
              ref={popupRef}
              tabIndex={-1}
              data-placement="below"
              onMouseDown={(event) => event.preventDefault()}
              className="scrollbar-themed absolute top-full right-0 left-0 z-30 mt-1 max-h-48 overflow-y-auto rounded-md border border-rule-strong bg-ink-raised p-1 shadow-md outline-none data-[placement=above]:top-auto data-[placement=above]:bottom-full data-[placement=above]:mt-0 data-[placement=above]:mb-1"
            >
              <ul
                id={listboxId}
                role="listbox"
                aria-label={listboxLabel}
                className="m-0 grid min-w-0 list-none gap-0.5 p-0"
              >
                {filtered.map((option, index) => {
                  const active = index === safeIndex;
                  return (
                    <li
                      key={option.id}
                      id={optionId(index)}
                      role="option"
                      aria-selected={active}
                      onMouseDown={(event) => event.preventDefault()}
                      onPointerMove={() => {
                        if (!active) setActiveIndex(index);
                      }}
                      onClick={() => add(option)}
                      className={cn(
                        'flex min-h-9 min-w-0 cursor-pointer items-center gap-2 rounded-[2px] border-l-2 px-2 text-sm text-sand select-none md:min-h-7 md:text-[13px]',
                        active ? 'border-rust bg-ink' : 'border-transparent hover:bg-ink',
                      )}
                    >
                      <Swatch color={option.color} />
                      <span className="min-w-0 truncate">{option.label}</span>
                    </li>
                  );
                })}
              </ul>
              {filtered.length === 0 && (
                <p role="status" className="m-0 px-2 py-1.5 text-[13px] text-ochre">
                  {noResultsText}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
