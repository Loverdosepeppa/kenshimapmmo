import { useState } from 'react';

/**
 * Vrai dès la première ouverture, puis le reste : un dialogue chargé à la demande n'est monté qu'au
 * premier besoin, puis reste monté pour garder son animation de fermeture et le retour du focus.
 */
export function useOpenedOnce(open: boolean): boolean {
  const [opened, setOpened] = useState(open);
  if (open && !opened) setOpened(true);
  return opened || open;
}
