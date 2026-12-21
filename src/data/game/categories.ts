import {
  Castle,
  Flag,
  FlaskConical,
  House,
  Landmark,
  MapPin,
  Shield,
  Store,
  Tent,
  type LucideIcon,
} from 'lucide-react';
import type { GameCategoryId } from './categoryIds';

export type GameCategory = { id: GameCategoryId; Icon: LucideIcon };

export const GAME_CATEGORIES: readonly GameCategory[] = [
  { id: 'town', Icon: Castle },
  { id: 'village', Icon: House },
  { id: 'outpost', Icon: Flag },
  { id: 'ruins', Icon: Landmark },
  { id: 'ancient', Icon: FlaskConical },
  { id: 'camp', Icon: Tent },
  { id: 'military', Icon: Shield },
  { id: 'trade', Icon: Store },
  { id: 'other', Icon: MapPin },
];

const CATEGORY_BY_ID: ReadonlyMap<GameCategoryId, GameCategory> = new Map(
  GAME_CATEGORIES.map((category) => [category.id, category]),
);

export function getGameCategory(id: GameCategoryId): GameCategory {
  const category = CATEGORY_BY_ID.get(id);
  if (!category) throw new RangeError('Catégorie de lieu inconnue');
  return category;
}
