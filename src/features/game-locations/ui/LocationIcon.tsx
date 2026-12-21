import type { GameCategoryId, GameSourceType } from '@/data/game/categoryIds';
import { getGameCategory } from '@/data/game/categories';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import { resolveLocationIconUrl } from '@/icons/iconCatalog';
import { cn } from '@/lib/utils';

export function LocationIcon({
  category,
  sourceType,
  size = 14,
  className,
  packIdOverride,
}: {
  category: GameCategoryId;
  sourceType?: GameSourceType;
  size?: number;
  className?: string;
  packIdOverride?: string;
}) {
  const storePackId = useSettingsStore((s) => s.iconPackId);
  const packId = packIdOverride ?? storePackId;
  const imageUrl = resolveLocationIconUrl(packId, category, sourceType);

  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt=""
        aria-hidden="true"
        draggable={false}
        width={size}
        height={size}
        className={cn('inline-block shrink-0 object-contain', className)}
        style={{ width: size, height: size }}
      />
    );
  }

  const { Icon } = getGameCategory(category);
  return <Icon size={size} strokeWidth={2} aria-hidden="true" className={className} />;
}
