import { create } from 'zustand';

export type MapTargetRef = { kind: 'marker' | 'location'; id: string };

export const MAX_ROUTE_POINTS = 50;

type RouteSelectionState = {
  modeActive: boolean;
  points: readonly MapTargetRef[];
};

type RouteSelectionActions = {
  toggleMode(): void;
  setModeActive(active: boolean): void;
  togglePoint(ref: MapTargetRef): void;
  removePoint(ref: MapTargetRef): void;
  clearPoints(): void;
  resetSelection(): void;
};

export type RouteSelectionStore = RouteSelectionState & RouteSelectionActions;

export function indexOfTarget(points: readonly MapTargetRef[], ref: MapTargetRef): number {
  return points.findIndex((point) => point.kind === ref.kind && point.id === ref.id);
}

export const useRouteSelectionStore = create<RouteSelectionStore>()((set) => ({
  modeActive: false,
  points: [],

  toggleMode: () =>
    set((s) => (s.modeActive ? { modeActive: false, points: [] } : { modeActive: true })),

  setModeActive: (active) =>
    set((s) => {
      if (s.modeActive === active) return s;
      return active ? { modeActive: true } : { modeActive: false, points: [] };
    }),

  togglePoint: (ref) =>
    set((s) => {
      const index = indexOfTarget(s.points, ref);
      if (index >= 0) return { points: s.points.filter((_, i) => i !== index) };
      if (s.points.length >= MAX_ROUTE_POINTS) return s;
      return { points: [...s.points, { kind: ref.kind, id: ref.id }] };
    }),

  removePoint: (ref) =>
    set((s) => {
      const index = indexOfTarget(s.points, ref);
      return index < 0 ? s : { points: s.points.filter((_, i) => i !== index) };
    }),

  clearPoints: () => set((s) => (s.points.length === 0 ? s : { points: [] })),

  resetSelection: () =>
    set((s) => (!s.modeActive && s.points.length === 0 ? s : { modeActive: false, points: [] })),
}));
