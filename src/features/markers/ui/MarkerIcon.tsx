import {
  Compass,
  Coins,
  Flag,
  Home,
  Package,
  Pickaxe,
  Shield,
  Skull,
  Star,
  Swords,
  Tent,
  Users,
  type LucideIcon,
  type LucideProps,
} from 'lucide-react';
import { useId } from 'react';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import { resolveMarkerIconUrl } from '@/icons/iconCatalog';
import { MARKER_DEFAULTS, TRANSPARENT, type MarkerIconId } from '../model/marker';

const GLYPHS: Record<Exclude<MarkerIconId, 'none'>, LucideIcon> = {
  home: Home,
  shield: Shield,
  swords: Swords,
  pickaxe: Pickaxe,
  coins: Coins,
  skull: Skull,
  users: Users,
  package: Package,
  flag: Flag,
  tent: Tent,
  star: Star,
  compass: Compass,
};

const ICON_STROKE = 2.25;

export function MarkerIcon({
  icon,
  color,
  size,
  tintImage = true,
  ...rest
}: {
  icon: MarkerIconId;
  color: string;
  size: number;
  /** `false` : les icônes image gardent leurs couleurs d'origine (la couleur ne vaut que pour Lucide). */
  tintImage?: boolean;
} & Omit<LucideProps, 'color' | 'size'>) {
  const iconPackId = useSettingsStore((s) => s.iconPackId);
  const customIconPacks = useSettingsStore((s) => s.customIconPacks);
  const filterId = `marker-tint-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  if (icon === 'none' || color === TRANSPARENT) return null;

  const imageUrl = resolveMarkerIconUrl(iconPackId, icon, customIconPacks);
  if (imageUrl) {
    const useTint = tintImage && color.toLowerCase() !== MARKER_DEFAULTS.iconColor.toLowerCase();
    return (
      <svg
        aria-hidden="true"
        focusable="false"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        data-marker-icon={icon}
        {...rest}
      >
        {useTint && (
          <defs>
            <filter id={filterId} colorInterpolationFilters="sRGB">
              {/* Propriété CSS (et non attribut) : seule forme où var(--…) est résolue partout. */}
              <feFlood style={{ floodColor: color }} result="flood" />
              <feBlend mode="multiply" in="SourceGraphic" in2="flood" result="tinted" />
              <feComposite in="tinted" in2="SourceAlpha" operator="in" />
            </filter>
          </defs>
        )}
        <image
          href={imageUrl}
          x={0}
          y={0}
          width={24}
          height={24}
          preserveAspectRatio="xMidYMid meet"
          filter={useTint ? `url(#${filterId})` : undefined}
        />
      </svg>
    );
  }

  const Glyph = GLYPHS[icon];
  return (
    <Glyph
      aria-hidden="true"
      focusable="false"
      size={size}
      color={color}
      strokeWidth={ICON_STROKE}
      data-marker-icon={icon}
      {...rest}
    />
  );
}
