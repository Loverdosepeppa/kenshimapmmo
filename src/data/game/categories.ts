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

export type GameCategory = { id: GameCategoryId; label: string; Icon: LucideIcon };

export const GAME_CATEGORIES: readonly GameCategory[] = [
  { id: 'town', label: 'Villes', Icon: Castle },
  { id: 'village', label: 'Villages', Icon: House },
  { id: 'outpost', label: 'Avant-postes', Icon: Flag },
  { id: 'ruins', label: 'Ruines', Icon: Landmark },
  { id: 'ancient', label: 'Sites antiques', Icon: FlaskConical },
  { id: 'camp', label: 'Camps', Icon: Tent },
  { id: 'military', label: 'Bases militaires', Icon: Shield },
  { id: 'trade', label: 'Commerces et vendeurs', Icon: Store },
  { id: 'other', label: "Autres points d'intérêt", Icon: MapPin },
];

const CATEGORY_BY_ID: ReadonlyMap<GameCategoryId, GameCategory> = new Map(
  GAME_CATEGORIES.map((category) => [category.id, category]),
);

export function getGameCategory(id: GameCategoryId): GameCategory {
  const category = CATEGORY_BY_ID.get(id);
  if (!category) throw new RangeError('Catégorie de lieu inconnue');
  return category;
}
