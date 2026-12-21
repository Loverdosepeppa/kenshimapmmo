import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export function ColorField({
  id,
  label,
  value,
  onChange,
  onReset,
  resetLabel,
  resetDisabled,
  unset,
}: {
  id: string;
  label: string;
  value: string;
  onChange(value: string): void;
  onReset?(): void;
  resetLabel?: string;
  resetDisabled?: boolean;
  unset?: boolean;
}) {
  return (
    <div className="bg-ink-surface flex items-center gap-2 rounded-md border border-rule px-3 py-1.5">
      <Label
        htmlFor={id}
        className="min-w-0 flex-1 text-sm leading-snug font-normal break-words text-sand"
      >
        {label}
      </Label>
      <input
        id={id}
        type="color"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          'border-rule-strong h-7 w-9 shrink-0 cursor-pointer rounded-[2px] border bg-ink p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-ring',
          unset && 'opacity-50',
        )}
      />
      <span className="w-16 shrink-0 text-xs text-ochre tabular-nums">{unset ? '—' : value}</span>
      {onReset && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={resetLabel}
          disabled={resetDisabled}
          onClick={onReset}
        >
          <RotateCcw className="size-3.5" />
        </Button>
      )}
    </div>
  );
}
