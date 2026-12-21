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
  /** Touche affichée telle quelle quand elle ne se traduit pas (lettres, chiffres, F2…). */
  label: string;
  labelKey?: 'shortcuts.key.delete' | 'shortcuts.key.home';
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
