import type { SVGAttributes } from 'react';
import {
  MARKER_DEFAULTS,
  TRANSPARENT,
  type MarkerIconId,
  type MarkerShape as Shape,
} from '../model/marker';
import { markerOutline, type MarkerOutline } from '../model/outline';
import { MarkerIcon } from './MarkerIcon';

const INK_STROKE = 1.5;
const SELECTION_STROKE = 2;
const SELECTION_GAP = INK_STROKE / 2 + SELECTION_STROKE / 2;
const OUTER_RING_STROKE = 3;
const OUTER_RING_OFFSET = 3;
const PULSE_OFFSET = 4;
const HIGHLIGHT_OFFSET = 3;
const HIGHLIGHT_STROKE = 3.5;
const HIGHLIGHT_CASING_STROKE = 6.5;
const PREVIEW_DASH = '4 3';
const PREVIEW_CASING_STROKE = 3.5;
const PREVIEW_FILL_OPACITY = 0.6;
const ICON_RATIO = 0.6;
const TRIANGLE_ICON_RATIO = 0.42;
const EQUILATERAL_HEIGHT_RATIO = Math.sqrt(3) / 2;

type Point = { x: number; y: number };

function round(value: number): number {
  return Number(value.toFixed(4));
}

// Triangle équilatéral pointe en haut, centroïde au centre du cadre, contour compris dans le cadre.
function trianglePoints(size: number, grow: number): string {
  const half = size / 2;
  const height = 0.75 * size - INK_STROKE * 0.75;
  const inradius = height / 3;
  const factor = (inradius + grow) / inradius;
  const halfBase = height / (2 * EQUILATERAL_HEIGHT_RATIO);
  const vertices: Point[] = [
    { x: 0, y: (-2 * height) / 3 },
    { x: -halfBase, y: height / 3 },
    { x: halfBase, y: height / 3 },
  ];
  return vertices
    .map((p) => `${round(half + p.x * factor)},${round(half + p.y * factor)}`)
    .join(' ');
}

function Outline({
  shape,
  size,
  grow,
  ...paint
}: { shape: Shape; size: number; grow: number } & SVGAttributes<SVGElement>) {
  const half = size / 2;
  const inset = INK_STROKE / 2 - grow;
  if (shape === 'circle') return <circle cx={half} cy={half} r={round(half - inset)} {...paint} />;
  if (shape === 'square') {
    return (
      <rect
        x={round(inset)}
        y={round(inset)}
        width={round(size - 2 * inset)}
        height={round(size - 2 * inset)}
        {...paint}
      />
    );
  }
  return <polygon points={trianglePoints(size, grow)} strokeLinejoin="round" {...paint} />;
}

export function MarkerShape({
  shape,
  color,
  size,
  icon = 'none',
  iconColor = MARKER_DEFAULTS.iconColor,
  selected = false,
  preview = false,
  outline,
  highlightColor,
}: {
  shape: Shape;
  color: string;
  size: number;
  icon?: MarkerIconId;
  iconColor?: string;
  selected?: boolean;
  preview?: boolean;
  outline?: MarkerOutline;
  highlightColor?: string;
}) {
  const highlightGrow =
    SELECTION_GAP + OUTER_RING_OFFSET + (selected ? PULSE_OFFSET + HIGHLIGHT_OFFSET : 0);
  const outlineColor = outline ?? markerOutline(color);
  const transparent = color === TRANSPARENT;
  const iconSide = Math.round(size * (shape === 'triangle' ? TRIANGLE_ICON_RATIO : ICON_RATIO));
  const iconOffset = (size - iconSide) / 2;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
      focusable="false"
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        display: 'block',
        overflow: 'visible',
        pointerEvents: 'none',
        transform: 'translate(-50%, -50%)',
      }}
    >
      {selected && (
        <>
          <Outline
            shape={shape}
            size={size}
            grow={SELECTION_GAP}
            data-selection-inner=""
            fill="none"
            stroke="var(--sand)"
            strokeWidth={SELECTION_STROKE}
          />
          <Outline
            shape={shape}
            size={size}
            grow={SELECTION_GAP + OUTER_RING_OFFSET}
            data-selection=""
            fill="none"
            stroke="var(--rust)"
            strokeWidth={OUTER_RING_STROKE}
          />
          <Outline
            shape={shape}
            size={size}
            grow={SELECTION_GAP + OUTER_RING_OFFSET + PULSE_OFFSET}
            data-marker-pulse=""
            fill="none"
            stroke="var(--rust)"
            strokeWidth={SELECTION_STROKE}
          />
        </>
      )}
      {highlightColor !== undefined && (
        <g data-multiplayer-highlight="">
          <Outline
            shape={shape}
            size={size}
            grow={highlightGrow}
            fill="none"
            stroke="var(--sand)"
            strokeWidth={HIGHLIGHT_CASING_STROKE}
          />
          <Outline
            shape={shape}
            size={size}
            grow={highlightGrow}
            fill="none"
            stroke={highlightColor}
            strokeWidth={HIGHLIGHT_STROKE}
          />
          <Outline
            shape={shape}
            size={size}
            grow={highlightGrow + PULSE_OFFSET}
            data-marker-pulse=""
            fill="none"
            stroke={highlightColor}
            strokeWidth={SELECTION_STROKE}
          />
        </g>
      )}
      {preview ? (
        <>
          <Outline
            shape={shape}
            size={size}
            grow={0}
            fill={transparent ? 'none' : color}
            fillOpacity={PREVIEW_FILL_OPACITY}
            stroke="none"
          />
          <Outline
            shape={shape}
            size={size}
            grow={0}
            data-preview-casing=""
            fill="none"
            stroke="var(--ink)"
            strokeWidth={PREVIEW_CASING_STROKE}
          />
          <Outline
            shape={shape}
            size={size}
            grow={0}
            data-preview-dash=""
            fill="none"
            stroke="var(--sand)"
            strokeWidth={INK_STROKE}
            strokeDasharray={PREVIEW_DASH}
          />
        </>
      ) : transparent ? (
        <>
          <Outline
            shape={shape}
            size={size}
            grow={0}
            data-transparent-casing=""
            fill="none"
            stroke="var(--ink)"
            strokeWidth={PREVIEW_CASING_STROKE}
          />
          <Outline
            shape={shape}
            size={size}
            grow={0}
            data-transparent=""
            fill="none"
            stroke="var(--sand)"
            strokeWidth={INK_STROKE}
          />
        </>
      ) : (
        <Outline
          shape={shape}
          size={size}
          grow={0}
          fill={color}
          stroke={outlineColor === 'sand' ? 'var(--sand)' : 'var(--ink)'}
          strokeWidth={INK_STROKE}
        />
      )}
      <MarkerIcon icon={icon} color={iconColor} size={iconSide} x={iconOffset} y={iconOffset} />
    </svg>
  );
}
