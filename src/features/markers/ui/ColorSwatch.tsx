import { cn } from '@/lib/utils';
import { swatchStyle } from './swatchStyle';

export function ColorSwatch({ color, className }: { color: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('inline-block size-4 shrink-0 rounded-[2px] border border-ink', className)}
      style={swatchStyle(color)}
    />
  );
}

export function ColorDot({ color, className }: { color: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('inline-block size-2.5 shrink-0 rounded-full border border-ink', className)}
      style={{ backgroundColor: color }}
    />
  );
}
