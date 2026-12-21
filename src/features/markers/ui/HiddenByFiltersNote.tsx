import { EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n';
import { useMarkersStore } from '../state/markersStore';
import { isHiddenByFilters } from '../state/visibleMarkers';

export function HiddenByFiltersNote({ id }: { id: string }) {
  const hidden = useMarkersStore((s) => isHiddenByFilters(s, id));
  const resetFilters = useMarkersStore((s) => s.resetFilters);
  const { t } = useI18n();
  if (!hidden) return null;
  return (
    <div className="m-0 flex items-center gap-1.5 border-b border-rule px-4 py-2 text-[13px] text-ochre">
      <EyeOff aria-hidden="true" className="size-3.5 shrink-0" />
      <p className="m-0 min-w-0 flex-1">{t('markers.hiddenByFilters')}</p>
      <Button type="button" variant="outline" size="xs" onClick={resetFilters}>
        {t('app.show')}
      </Button>
    </div>
  );
}
