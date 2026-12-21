export type ShortcutActionId =
  | 'toggleAddMode'
  | 'focusSearch'
  | 'openSettings'
  | 'toggleRegistry'
  | 'recenterMap'
  | 'deleteMarker'
  | 'exportMarkers';

export interface WhitelistedShortcut {
  id: string;
  key: string;
  label: string;
  shift?: boolean;
  alt?: boolean;
  noteKey?: 'settings.shortcuts.noteFirefox' | 'settings.shortcuts.noteAzerty';
}

export interface ShortcutActionMeta {
  id: ShortcutActionId;
  labelKey:
    | 'settings.shortcuts.action.toggleAddMode'
    | 'settings.shortcuts.action.focusSearch'
    | 'settings.shortcuts.action.openSettings'
    | 'settings.shortcuts.action.toggleRegistry'
    | 'settings.shortcuts.action.recenterMap'
    | 'settings.shortcuts.action.deleteMarker'
    | 'settings.shortcuts.action.exportMarkers';
  defaultShortcut: string | null;
  requiresViewSheet?: boolean;
}

export interface ShortcutsConfig {
  enabled: boolean;
  bindings: Record<ShortcutActionId, string | null>;
}
