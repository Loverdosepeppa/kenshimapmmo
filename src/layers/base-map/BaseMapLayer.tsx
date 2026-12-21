import { useI18n } from '@/i18n';
import { useMapImage } from '@/map/useMapImage';

export function BaseMapLayer() {
  const state = useMapImage();
  const { t } = useI18n();
  if (state.status !== 'ready') return null;

  const { image } = state;
  return (
    <img
      src={image.url}
      alt={image.isPlaceholder ? t('map.placeholderAlt') : t('map.imageAlt')}
      width={image.size.width}
      height={image.size.height}
      draggable={false}
      decoding="async"
      className="absolute inset-0 size-full"
    />
  );
}
