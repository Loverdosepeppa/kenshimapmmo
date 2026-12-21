import type { ComponentType } from 'react';
import type { LayerRenderProps } from '@/layers/types';
import type { NormalizedPoint } from '@/map/coords';
import { MapAnchor } from '@/map/viewport/MapAnchor';

type DebugAnchor = { position: NormalizedPoint; interactive?: boolean };

const ANCHORS: readonly DebugAnchor[] = [
  { position: { u: 0, v: 0 } },
  { position: { u: 1, v: 0 } },
  { position: { u: 0, v: 1 } },
  { position: { u: 1, v: 1 } },
  { position: { u: 0.5, v: 0.5 }, interactive: true },
  { position: { u: 0.25, v: 0.75 } },
];

const CROSS_SIZE = 12;

function Cross() {
  const half = CROSS_SIZE / 2;
  return (
    <svg
      width={CROSS_SIZE}
      height={CROSS_SIZE}
      viewBox={`0 0 ${CROSS_SIZE} ${CROSS_SIZE}`}
      className="absolute overflow-visible"
      style={{ left: -half, top: -half }}
      aria-hidden="true"
    >
      <path
        d={`M0 ${half}H${CROSS_SIZE}M${half} 0V${CROSS_SIZE}`}
        stroke="var(--rust)"
        strokeWidth={2}
        fill="none"
      />
    </svg>
  );
}

export const AnchorsDebugLayer: ComponentType<LayerRenderProps> = () => {
  return (
    <div data-layer="anchors-debug" className="absolute inset-0">
      {ANCHORS.map(({ position, interactive }) => (
        <MapAnchor
          key={`${position.u}-${position.v}`}
          position={position}
          interactive={interactive}
          data-testid={`anchor-${position.u}-${position.v}`}
        >
          <Cross />
        </MapAnchor>
      ))}
    </div>
  );
};
