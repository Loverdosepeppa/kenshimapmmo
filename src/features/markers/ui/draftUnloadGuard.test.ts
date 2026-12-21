import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMarker, draftAt } from '../model/marker';
import { useMarkersStore } from '../state/markersStore';
import { startDraftUnloadGuard, warnIfDraftDirty, type UnloadTarget } from './draftUnloadGuard';

function unloadEvent() {
  return { preventDefault: vi.fn(), returnValue: undefined as unknown };
}

describe('alerte avant fermeture avec un brouillon modifié', () => {
  afterEach(() => {
    useMarkersStore.setState({ sheet: { kind: 'closed' } });
  });

  it('ne prévient pas sans brouillon ou avec un brouillon intact', () => {
    const event = unloadEvent();
    expect(warnIfDraftDirty(event)).toBe(false);
    useMarkersStore.setState({ sheet: { kind: 'create', draft: draftAt({ u: 0.5, v: 0.5 }) } });
    expect(warnIfDraftDirty(event)).toBe(false);
    expect(event.preventDefault).not.toHaveBeenCalled();
  });

  it('prévient pour une création saisie', () => {
    useMarkersStore.setState({
      sheet: { kind: 'create', draft: { ...draftAt({ u: 0.5, v: 0.5 }), name: 'Camp' } },
    });
    const event = unloadEvent();
    expect(warnIfDraftDirty(event)).toBe(true);
    expect(event.preventDefault).toHaveBeenCalled();
    expect(event.returnValue).toBe('');
  });

  it('prévient pour une modification non enregistrée et s’abonne à beforeunload', () => {
    const draft = { ...draftAt({ u: 0.2, v: 0.2 }), name: 'Base' };
    const original = createMarker(draft);
    useMarkersStore.setState({
      sheet: {
        kind: 'edit',
        id: original.id,
        original,
        draft: { ...draft, description: 'Nouvelle note' },
      },
    });
    const listeners: ((event: BeforeUnloadEvent) => void)[] = [];
    const target: UnloadTarget = {
      addEventListener: (_type, listener) => listeners.push(listener),
      removeEventListener: (_type, listener) => listeners.splice(listeners.indexOf(listener), 1),
    };
    const stop = startDraftUnloadGuard(target);
    const event = unloadEvent();
    listeners[0]?.(event as unknown as BeforeUnloadEvent);
    expect(event.preventDefault).toHaveBeenCalled();
    stop();
    expect(listeners).toHaveLength(0);
  });
});
