import type { ComponentType } from 'react';
import type { Size } from '@/map/coords';

export type LayerKind = 'points' | 'polylines' | 'polygons' | 'raster';
export type LayerOrigin = 'game' | 'user';
export type LayerRenderProps = { imageSize: Size };

export type LayerDefinition = {
  id: string;
  label: string;
  kind: LayerKind;
  origin: LayerOrigin;
  defaultVisible: boolean;
  zIndex: number;
  exclusiveGroup?: 'base';
  Renderer: ComponentType<LayerRenderProps>;
};
