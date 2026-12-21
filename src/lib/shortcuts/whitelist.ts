import type { MessageKey } from '@/i18n/messages/fr-FR';
import type { MessageParams } from '@/i18n/types';
import type {
  ShortcutActionId,
  ShortcutActionMeta,
  ShortcutsConfig,
  WhitelistedShortcut,
} from './types';

// Liste blanche sans conflit avec les commandes du système et du navigateur (Ctrl/Cmd/Alt + lettre,
// Ctrl+W/T/N/R/L/F/S/P, F5, F11, etc.).
export const SHORTCUT_WHITELIST: readonly WhitelistedShortcut[] = [
  { id: 'm', key: 'm', label: 'M', noteKey: 'settings.shortcuts.noteAzerty' },
  { id: '/', key: '/', label: '/', noteKey: 'settings.shortcuts.noteFirefox' },
  { id: 'b', key: 'b', label: 'B', noteKey: 'settings.shortcuts.noteAzerty' },
  { id: 'c', key: 'c', label: 'C', noteKey: 'settings.shortcuts.noteAzerty' },
  { id: 'e', key: 'e', label: 'E', noteKey: 'settings.shortcuts.noteAzerty' },
  { id: 'f', key: 'f', label: 'F', noteKey: 'settings.shortcuts.noteAzerty' },
  { id: 'g', key: 'g', label: 'G', noteKey: 'settings.shortcuts.noteAzerty' },
  { id: 'k', key: 'k', label: 'K', noteKey: 'settings.shortcuts.noteAzerty' },
  { id: 'l', key: 'l', label: 'L', noteKey: 'settings.shortcuts.noteAzerty' },
  { id: 'n', key: 'n', label: 'N', noteKey: 'settings.shortcuts.noteAzerty' },
  { id: 'p', key: 'p', label: 'P', noteKey: 'settings.shortcuts.noteAzerty' },
  { id: 'r', key: 'r', label: 'R', noteKey: 'settings.shortcuts.noteAzerty' },
  { id: 's', key: 's', label: 'S', noteKey: 'settings.shortcuts.noteAzerty' },
  { id: 'x', key: 'x', label: 'X', noteKey: 'settings.shortcuts.noteAzerty' },
  { id: 'Shift+M', key: 'm', shift: true, label: 'M' },
  { id: 'Shift+S', key: 's', shift: true, label: 'S' },
  { id: 'Shift+E', key: 'e', shift: true, label: 'E' },
  { id: 'Shift+R', key: 'r', shift: true, label: 'R' },
  { id: 'Shift+L', key: 'l', shift: true, label: 'L' },
  { id: 'Shift+P', key: 'p', shift: true, label: 'P' },
  { id: 'Delete', key: 'Delete', label: 'Delete', labelKey: 'shortcuts.key.delete' },
  { id: 'Home', key: 'Home', label: 'Home', labelKey: 'shortcuts.key.home' },
  { id: '0', key: '0', label: '0', noteKey: 'settings.shortcuts.noteAzerty' },
  { id: 'F2', key: 'F2', label: 'F2' },
  { id: 'F4', key: 'F4', label: 'F4' },
  { id: 'F8', key: 'F8', label: 'F8' },
  { id: 'F9', key: 'F9', label: 'F9' },
] as const;

export const WHITELIST_BY_ID = new Map<string, WhitelistedShortcut>(
  SHORTCUT_WHITELIST.map((item) => [item.id, item]),
);

export const SHORTCUT_ACTIONS: readonly ShortcutActionMeta[] = [
  {
    id: 'toggleAddMode',
    labelKey: 'settings.shortcuts.action.toggleAddMode',
    defaultShortcut: 'm',
  },
  {
    id: 'focusSearch',
    labelKey: 'settings.shortcuts.action.focusSearch',
    defaultShortcut: '/',
  },
  {
    id: 'openSettings',
    labelKey: 'settings.shortcuts.action.openSettings',
    defaultShortcut: 'Shift+P',
  },
  {
    id: 'toggleRegistry',
    labelKey: 'settings.shortcuts.action.toggleRegistry',
    defaultShortcut: 'b',
  },
  {
    id: 'recenterMap',
    labelKey: 'settings.shortcuts.action.recenterMap',
    defaultShortcut: 'Home',
  },
  {
    id: 'deleteMarker',
    labelKey: 'settings.shortcuts.action.deleteMarker',
    defaultShortcut: 'Delete',
    requiresViewSheet: true,
  },
  {
    id: 'exportMarkers',
    labelKey: 'settings.shortcuts.action.exportMarkers',
    defaultShortcut: null,
  },
] as const;

export function defaultShortcutsConfig(): ShortcutsConfig {
  const bindings = {} as Record<ShortcutActionId, string | null>;
  for (const action of SHORTCUT_ACTIONS) {
    bindings[action.id] = action.defaultShortcut;
  }
  return { enabled: true, bindings };
}

export function isWhitelistedShortcut(id: string | null): boolean {
  return id === null || WHITELIST_BY_ID.has(id);
}

export function matchesShortcut(event: KeyboardEvent, shortcutId: string): boolean {
  const spec = WHITELIST_BY_ID.get(shortcutId);
  if (!spec) return false;
  if (event.ctrlKey || event.metaKey) return false;
  if (event.altKey && !event.getModifierState('AltGraph')) return false;

  const eventKey = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  const specKey = spec.key.length === 1 ? spec.key.toLowerCase() : spec.key;

  if (spec.id === 'Delete') {
    const isMacBackspace =
      typeof navigator !== 'undefined' &&
      /Mac|iPhone|iPad/i.test(navigator.platform) &&
      event.key === 'Backspace';
    return (event.key === 'Delete' || isMacBackspace) && !event.shiftKey;
  }

  if (eventKey !== specKey) return false;
  if (spec.shift) return event.shiftKey;
  // En AZERTY, '/' ou '0' demandent Maj : Maj n'est refusé que pour les lettres et touches nommées.
  const isLetter = /^[a-z]$/.test(specKey);
  if (isLetter && event.shiftKey) return false;
  return true;
}

export function findShortcutConflict(
  bindings: Record<ShortcutActionId, string | null>,
  actionId: ShortcutActionId,
  candidate: string | null,
): ShortcutActionId | null {
  if (candidate === null) return null;
  for (const action of SHORTCUT_ACTIONS) {
    if (action.id !== actionId && bindings[action.id] === candidate) {
      return action.id;
    }
  }
  return null;
}

type Translate = (key: MessageKey, params?: MessageParams) => string;

/** Libellé de la touche dans la langue de l'interface (« Maj + M », « Suppr »…). */
export function formatShortcutLabel(shortcutId: string | null, t: Translate): string {
  if (!shortcutId) return '';
  const spec = WHITELIST_BY_ID.get(shortcutId);
  if (!spec) return shortcutId;
  const key = spec.labelKey ? t(spec.labelKey) : spec.label;
  return spec.shift ? t('shortcuts.withShift', { key }) : key;
}
