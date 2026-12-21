import type { MessageKey } from '@/i18n';
import { isBuiltinStatusId } from '@/lib/builtinStatuses';
import { isBuiltinMarkerCategory } from '../model/customCategories';
import {
  TRANSPARENT,
  type BuiltinMarkerCategory,
  type MarkerCategory,
  type MarkerIconId,
  type MarkerShape,
  type MarkerStatus,
} from '../model/marker';

const COLOR_KEYS: Readonly<Record<string, MessageKey>> = {
  '#d94b3d': 'markers.color.red',
  '#4f9d57': 'markers.color.green',
  '#3b82c4': 'markers.color.blue',
  '#d4a738': 'markers.color.yellow',
  '#141414': 'markers.color.black',
  '#f5f5f5': 'markers.color.white',
  [TRANSPARENT]: 'markers.color.transparent',
};

export const categoryKey = (id: BuiltinMarkerCategory) => `markers.category.${id}` as MessageKey;
export function categoryLabel(category: MarkerCategory, t: (key: MessageKey) => string): string {
  return isBuiltinMarkerCategory(category) ? t(categoryKey(category)) : category;
}
export const statusKey = (id: MarkerStatus) => `markers.status.${id}` as MessageKey;
export function statusLabel(status: MarkerStatus, t: (key: MessageKey) => string): string {
  return isBuiltinStatusId(status) ? t(statusKey(status)) : status;
}
export const shapeKey = (id: MarkerShape) => `markers.shape.${id}` as MessageKey;
export const iconKey = (id: Exclude<MarkerIconId, 'none'>) => `markers.icon.${id}` as MessageKey;

export function colorKey(color: string): MessageKey | null {
  return Object.hasOwn(COLOR_KEYS, color) ? (COLOR_KEYS[color] ?? null) : null;
}
