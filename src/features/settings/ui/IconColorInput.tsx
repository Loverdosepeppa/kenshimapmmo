import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { DEFAULT_CITY_LABEL_COLOR } from '../model/settings';

export function IconColorInput({
  id,
  value,
  label,
  resetLabel,
  onChange,
  onReset,
}: {
  id?: string;
  value: string | undefined;
  label: string;
  resetLabel: string;
  onChange(color: string): void;
  onReset(): void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-1">
      <input
        id={id}
        type="color"
        aria-label={label}
        title={label}
        value={value ?? DEFAULT_CITY_LABEL_COLOR}
        onChange={(event) => onChange(event.target.value.toLowerCase())}
        className={cn(
          'border-rule-strong h-7 w-9 shrink-0 cursor-pointer rounded-[2px] border bg-ink p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-ring',
          value === undefined && 'opacity-50',
        )}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={resetLabel}
        title={resetLabel}
        disabled={value === undefined}
        onClick={onReset}
      >
        <RotateCcw className="size-3.5" />
      </Button>
    </div>
  );
}
