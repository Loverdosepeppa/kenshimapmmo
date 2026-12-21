import { useEffect, useState } from 'react';
import { LocateFixed, Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useI18n } from '@/i18n';
import { isAtMaxScale, isAtMinScale, viewportBridge } from '@/map/viewport/viewportBridge';

type Limits = { attached: boolean; canZoomIn: boolean; canZoomOut: boolean };

function limits(): Limits {
  const view = viewportBridge.get();
  const bounds = viewportBridge.getBounds();
  if (!view || !bounds) return { attached: false, canZoomIn: false, canZoomOut: false };
  const scale = viewportBridge.getTargetScale() ?? view.scale;
  return {
    attached: true,
    canZoomIn: !isAtMaxScale(scale, bounds),
    canZoomOut: !isAtMinScale(scale, bounds),
  };
}

function ZoomButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label={label}
          aria-disabled={disabled || undefined}
          className="bg-ink-raised aria-disabled:opacity-50 aria-disabled:hover:bg-ink-raised"
          onClick={(event) => {
            if (event.detail === 0) event.preventDefault();
            if (!disabled) onClick();
          }}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="left">{label}</TooltipContent>
    </Tooltip>
  );
}

export function ZoomControls() {
  const [state, setState] = useState(limits);
  const { t } = useI18n();

  useEffect(() => {
    const update = () => {
      const next = limits();
      setState((current) =>
        current.attached === next.attached &&
        current.canZoomIn === next.canZoomIn &&
        current.canZoomOut === next.canZoomOut
          ? current
          : next,
      );
    };
    update();
    return viewportBridge.subscribe(update);
  }, []);

  return (
    <div
      data-zoom-controls
      className="absolute right-[calc(0.75rem+var(--sheet-inset,0px))] bottom-3 z-10 flex cursor-default flex-col gap-1"
    >
      <ZoomButton
        label={t('map.zoomIn')}
        disabled={!state.canZoomIn}
        onClick={viewportBridge.zoomIn}
      >
        <Plus />
      </ZoomButton>
      <ZoomButton
        label={t('map.zoomOut')}
        disabled={!state.canZoomOut}
        onClick={viewportBridge.zoomOut}
      >
        <Minus />
      </ZoomButton>
      <ZoomButton label={t('map.recenter')} disabled={!state.attached} onClick={viewportBridge.fit}>
        <LocateFixed />
      </ZoomButton>
    </div>
  );
}
