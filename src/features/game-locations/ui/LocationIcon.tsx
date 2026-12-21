import { PawPrint } from 'lucide-react';
import { useId } from 'react';
import type { GameCategoryId, GameSourceType } from '@/data/game/categoryIds';
import { getGameCategory } from '@/data/game/categories';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import { resolveLocationIcon } from '@/icons/iconCatalog';
import { cn } from '@/lib/utils';

export function LocationIcon({
  category,
  sourceType,
  size = 14,
  className,
  packIdOverride,
  colorOverride,
}: {
  category: GameCategoryId;
  sourceType?: GameSourceType;
  size?: number;
  className?: string;
  packIdOverride?: string;
  colorOverride?: string;
}) {
  const storePackId = useSettingsStore((s) => s.iconPackId);
  const categoryIconOverrides = useSettingsStore((s) => s.categoryIconOverrides);
  const customIconPacks = useSettingsStore((s) => s.customIconPacks);
  const filterId = `tint-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const packId = packIdOverride ?? storePackId;
  const icon = resolveLocationIcon(
    packId,
    category,
    sourceType,
    packIdOverride ? undefined : categoryIconOverrides,
    customIconPacks,
  );
  const finalColor = colorOverride ?? icon.color;

  if (icon.kind === 'image') {
    if (finalColor === undefined) {
      return (
        <img
          src={icon.url}
          alt=""
          aria-hidden="true"
          draggable={false}
          width={size}
          height={size}
          className={cn('inline-block shrink-0 object-contain', className)}
          style={{ width: size, height: size, imageRendering: 'auto' }}
        />
      );
    }
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        aria-hidden="true"
        className={cn('inline-block shrink-0', className)}
      >
        <defs>
          <filter id={filterId} colorInterpolationFilters="sRGB">
            <feFlood floodColor={finalColor} result="f" />
            <feBlend mode="multiply" in="SourceGraphic" in2="f" result="m" />
            <feComposite in="m" in2="SourceAlpha" operator="in" />
          </filter>
        </defs>
        <image
          href={icon.url}
          x={0}
          y={0}
          width={24}
          height={24}
          preserveAspectRatio="xMidYMid meet"
          filter={`url(#${filterId})`}
        />
      </svg>
    );
  }

  const Icon = icon.slot === 'nest' ? PawPrint : getGameCategory(icon.slot).Icon;
  return (
    <Icon
      size={size}
      strokeWidth={2}
      aria-hidden="true"
      className={className}
      {...(finalColor !== undefined ? { color: finalColor } : {})}
    />
  );
}
