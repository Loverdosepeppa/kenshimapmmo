import type { MarkerIconId, MarkerShape as Shape } from '../model/marker';
import { MarkerShape } from './MarkerShape';

export function ShapeGlyph({
  shape,
  color,
  size = 16,
  icon,
  iconColor,
}: {
  shape: Shape;
  color: string;
  size?: number;
  icon?: MarkerIconId;
  iconColor?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className="relative inline-block shrink-0"
      style={{ width: size, height: size }}
    >
      <span style={{ position: 'absolute', left: '50%', top: '50%' }}>
        <MarkerShape
          shape={shape}
          color={color}
          size={size}
          icon={icon}
          iconColor={iconColor}
          outline="sand"
        />
      </span>
    </span>
  );
}
