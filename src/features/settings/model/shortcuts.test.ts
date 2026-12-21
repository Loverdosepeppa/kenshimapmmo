import { describe, expect, it } from 'vitest';
import { defaultShortcutsConfig } from '@/lib/shortcuts/whitelist';
import { resolveShortcutBindings } from './settings';

describe('resolveShortcutBindings', () => {
  it('garde les valeurs par défaut quand rien n’est enregistré', () => {
    expect(resolveShortcutBindings({})).toEqual(defaultShortcutsConfig().bindings);
  });

  it('une liaison explicite gagne contre la valeur par défaut d’une action placée avant elle', () => {
    const bindings = resolveShortcutBindings({ toggleRegistry: 'm' });
    expect(bindings.toggleRegistry).toBe('m');
    expect(bindings.toggleAddMode).toBeNull();
    expect(bindings.focusSearch).toBe('/');
  });

  it('garde une désactivation explicite et écarte les touches inconnues ou en double', () => {
    const bindings = resolveShortcutBindings({
      toggleAddMode: null,
      focusSearch: 'Ctrl+W',
      openSettings: 'k',
      recenterMap: 'k',
    });
    expect(bindings.toggleAddMode).toBeNull();
    expect(bindings.focusSearch).toBeNull();
    expect(bindings.openSettings).toBe('k');
    expect(bindings.recenterMap).toBeNull();
    expect(bindings.toggleRegistry).toBe('b');
  });

  it('ne réattribue pas un défaut déjà pris par une liaison explicite', () => {
    const bindings = resolveShortcutBindings({ exportMarkers: 'Delete' });
    expect(bindings.exportMarkers).toBe('Delete');
    expect(bindings.deleteMarker).toBeNull();
  });
});
