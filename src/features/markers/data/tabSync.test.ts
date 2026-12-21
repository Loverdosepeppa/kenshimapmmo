import { describe, expect, it, vi } from 'vitest';
import { openTabChannel } from './tabSync';

function fakeBus() {
  const channels: FakeChannel[] = [];
  class FakeChannel {
    listeners = new Set<(event: MessageEvent) => void>();
    closed = false;
    constructor() {
      channels.push(this);
    }
    postMessage(data: unknown) {
      for (const other of channels) {
        if (other === this || other.closed) continue;
        for (const listener of other.listeners) listener({ data } as MessageEvent);
      }
    }
    addEventListener(_type: 'message', listener: (event: MessageEvent) => void) {
      this.listeners.add(listener);
    }
    removeEventListener(_type: 'message', listener: (event: MessageEvent) => void) {
      this.listeners.delete(listener);
    }
    close() {
      this.closed = true;
    }
  }
  return () => new FakeChannel();
}

describe('openTabChannel', () => {
  it('ne transmet que les messages du sujet écouté', () => {
    const factory = fakeBus();
    const a = openTabChannel('sync', factory)!;
    const b = openTabChannel('sync', factory)!;
    const markers = vi.fn();
    const annotations = vi.fn();
    const multiplayer = vi.fn();
    b.subscribe(markers);
    b.subscribe(annotations, 'annotations');
    b.subscribe(multiplayer, 'multiplayer');

    a.notify();
    a.notify('annotations');
    a.notify('annotations');

    expect(markers).toHaveBeenCalledTimes(1);
    expect(annotations).toHaveBeenCalledTimes(2);
    expect(multiplayer).not.toHaveBeenCalled();
  });

  it('ignore les messages inconnus et se désabonne', () => {
    const factory = fakeBus();
    const a = openTabChannel('sync', factory)!;
    const b = openTabChannel('sync', factory)!;
    const listener = vi.fn();
    const off = b.subscribe(listener, 'customFilters');
    off();
    a.notify('customFilters');
    expect(listener).not.toHaveBeenCalled();
  });

  it('isole le sujet des catégories personnalisées', () => {
    const factory = fakeBus();
    const a = openTabChannel('sync', factory)!;
    const b = openTabChannel('sync', factory)!;
    const categories = vi.fn();
    const filters = vi.fn();
    b.subscribe(categories, 'customCategories');
    b.subscribe(filters, 'customFilters');
    a.notify('customCategories');
    expect(categories).toHaveBeenCalledTimes(1);
    expect(filters).not.toHaveBeenCalled();
  });

  it('renvoie null sans BroadcastChannel et tolère une double fermeture', () => {
    expect(openTabChannel('sync', () => null)).toBeNull();
    const channel = openTabChannel('sync', fakeBus())!;
    channel.close();
    expect(() => channel.close()).not.toThrow();
  });
});
