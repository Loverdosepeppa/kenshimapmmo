import { useEffect, useRef, type HTMLAttributes, type ReactNode } from 'react';
import { clampNormalized, type NormalizedPoint } from '@/map/coords';
import { trackInverseScale } from '@/map/viewport/inverseScale';
import { MAP_CLICKABLE_CLASS, MAP_INTERACTIVE_CLASS } from '@/map/viewport/interaction';

type AnchorDomProps = Pick<
  HTMLAttributes<HTMLDivElement>,
  | 'onPointerDown'
  | 'onClick'
  | 'onKeyDown'
  | 'tabIndex'
  | 'role'
  | 'aria-label'
  | 'aria-pressed'
  | 'className'
> & {
  'data-testid'?: string;
  'data-marker-id'?: string;
  'data-preview'?: boolean;
  'data-dragging'?: boolean;
};

const warnedIds = new Set<string>();

function trackScale(element: HTMLDivElement | null): (() => void) | undefined {
  return element ? trackInverseScale(element) : undefined;
}

function percent(unit: number): string {
  return `${Number((unit * 100).toFixed(6))}%`;
}

function isFinitePoint(p: NormalizedPoint): boolean {
  return Number.isFinite(p.u) && Number.isFinite(p.v);
}

// Contrat : les conteneurs de couches sont `pointer-events: none` ; une ancre ne reçoit le pointeur que si elle
// s'y engage. `interactive` le capte et exclut le pan (marqueur déplaçable) ; `panThrough` capte le clic mais
// laisse le pan commencer dessus (lieu en lecture seule). `interactive` l'emporte si les deux sont posés.
export function MapAnchor({
  position,
  interactive = false,
  panThrough = false,
  children,
  className,
  ...rest
}: {
  position: NormalizedPoint;
  interactive?: boolean;
  panThrough?: boolean;
  children?: ReactNode;
} & AnchorDomProps) {
  const finite = isFinitePoint(position);
  const markerId = rest['data-marker-id'];
  const warnedInstance = useRef(false);

  useEffect(() => {
    if (finite) return;
    if (markerId === undefined) {
      if (warnedInstance.current) return;
      warnedInstance.current = true;
    } else {
      if (warnedIds.has(markerId)) return;
      warnedIds.add(markerId);
    }
    console.warn(
      markerId === undefined
        ? 'Ancre ignorée : position non finie.'
        : `Marqueur ${markerId} ignoré : position non finie.`,
    );
  }, [finite, markerId]);

  if (!finite) return null;

  const { u, v } = clampNormalized(position);
  const receivesPointer = interactive || panThrough;
  const anchorClass = interactive
    ? MAP_INTERACTIVE_CLASS
    : panThrough
      ? MAP_CLICKABLE_CLASS
      : undefined;
  return (
    <div
      data-map-anchor
      className={[anchorClass, className].filter(Boolean).join(' ') || undefined}
      style={{
        position: 'absolute',
        left: percent(u),
        top: percent(v),
        width: 0,
        height: 0,
        pointerEvents: receivesPointer ? 'auto' : 'none',
      }}
      {...rest}
    >
      <div ref={trackScale} style={{ transformOrigin: '0 0' }}>
        {children}
      </div>
    </div>
  );
}
