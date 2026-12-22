export const REGISTRY_TAB_KEY = 'kenshi-map.registry-tab';

export type RegistryTab = 'locations' | 'markers' | 'players' | 'factions';

const DEFAULT_TAB: RegistryTab = 'locations';

function isRegistryTab(value: unknown): value is RegistryTab {
  return (
    value === 'locations' || value === 'markers' || value === 'players' || value === 'factions'
  );
}

export function readRegistryTab(): RegistryTab {
  try {
    const stored = sessionStorage.getItem(REGISTRY_TAB_KEY);
    return isRegistryTab(stored) ? stored : DEFAULT_TAB;
  } catch {
    return DEFAULT_TAB;
  }
}

export function writeRegistryTab(tab: RegistryTab): void {
  try {
    sessionStorage.setItem(REGISTRY_TAB_KEY, tab);
  } catch {
    // Stockage de session indisponible : onglet oublié au rechargement.
  }
}

const markersTabListeners = new Set<() => void>();

export function requestMarkersTab(): void {
  writeRegistryTab('markers');
  markersTabListeners.forEach((listener) => listener());
}

export function onMarkersTabRequested(listener: () => void): () => void {
  markersTabListeners.add(listener);
  return () => {
    markersTabListeners.delete(listener);
  };
}

const locationsTabListeners = new Set<() => void>();

export function requestLocationsTab(): void {
  writeRegistryTab('locations');
  locationsTabListeners.forEach((listener) => listener());
}

export function onLocationsTabRequested(listener: () => void): () => void {
  locationsTabListeners.add(listener);
  return () => {
    locationsTabListeners.delete(listener);
  };
}
