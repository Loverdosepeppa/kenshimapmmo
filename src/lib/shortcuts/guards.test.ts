import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { blocksGlobalShortcut, isInsideSheetOrControl, isTypingTarget } from './guards';

// DOM minimal : seuls les sélecteurs simples utilisés par les gardes sont reconnus.
const SIMPLE = /^([a-z]+)?(?:\[([\w-]+)(?:="([^"]*)")?\])?$/;

class FakeElement extends EventTarget {
  readonly tagName: string;
  readonly attributes: Map<string, string>;
  parent: FakeElement | null = null;
  isContentEditable = false;

  constructor(tag: string, attributes: Record<string, string> = {}) {
    super();
    this.tagName = tag.toUpperCase();
    this.attributes = new Map(Object.entries(attributes));
  }

  append(child: FakeElement): FakeElement {
    child.parent = this;
    return child;
  }

  hasAttribute(name: string): boolean {
    return this.attributes.has(name);
  }

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }

  matches(selectors: string): boolean {
    return selectors.split(',').some((raw) => {
      const match = SIMPLE.exec(raw.trim());
      if (!match) throw new Error(`sélecteur non géré : ${raw}`);
      const [, tag, attr, value] = match;
      if (tag && this.tagName !== tag.toUpperCase()) return false;
      if (attr && !this.attributes.has(attr)) return false;
      if (attr && value !== undefined && this.attributes.get(attr) !== value) return false;
      return true;
    });
  }

  closest(selectors: string): FakeElement | null {
    if (this.matches(selectors)) return this;
    return this.parent?.closest(selectors) ?? null;
  }
}

class FakeInput extends FakeElement {
  readonly type: string;

  constructor(type: string) {
    super('input', { type });
    this.type = type;
  }
}

function el(tag: string, attributes: Record<string, string> = {}, parent?: FakeElement) {
  const node = new FakeElement(tag, attributes);
  return parent ? parent.append(node) : node;
}

beforeEach(() => {
  vi.stubGlobal('Element', FakeElement);
  vi.stubGlobal('HTMLElement', FakeElement);
  vi.stubGlobal('HTMLInputElement', FakeInput);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('blocksGlobalShortcut', () => {
  it('laisse passer les raccourcis depuis un bouton de barre d’outils, de zoom ou une pastille', () => {
    const toolbar = el('div', { role: 'toolbar' });
    const button = el('button', {}, toolbar);
    const zoom = el('button', { 'aria-label': 'Zoom +' });
    const pin = el('div', { role: 'button' }, el('div', { 'data-layer': 'user-markers' }));
    for (const target of [button, zoom, pin]) {
      for (const key of ['m', '/', 'b', 'Home', 'P']) {
        expect(blocksGlobalShortcut(target, key), `${key}`).toBe(false);
      }
    }
  });

  it('ne détourne jamais Entrée ou Espace sur un élément activable', () => {
    const button = el('button');
    const link = el('a', { href: '#x' });
    const checkbox = el('button', { role: 'checkbox' });
    for (const target of [button, link, checkbox]) {
      expect(blocksGlobalShortcut(target, 'Enter')).toBe(true);
      expect(blocksGlobalShortcut(target, ' ')).toBe(true);
    }
  });

  it('bloque Suppr dans un formulaire mais pas sur un bouton de la barre d’outils', () => {
    const form = el('form');
    expect(blocksGlobalShortcut(el('button', {}, form), 'Delete')).toBe(true);
    expect(blocksGlobalShortcut(el('button', {}, form), 'Backspace')).toBe(true);
    expect(blocksGlobalShortcut(el('button', {}, el('div', { role: 'toolbar' })), 'Delete')).toBe(
      false,
    );
  });

  it('bloque tout dans les fiches, dialogues et widgets qui gèrent leurs touches', () => {
    const containers = [
      el('aside', { 'data-slot': 'marker-sheet' }),
      el('aside', { 'data-slot': 'location-sheet' }),
      el('aside', { 'data-slot': 'player-sheet' }),
      el('aside', { 'data-slot': 'faction-sheet' }),
      el('aside', { 'data-slot': 'game-faction-sheet' }),
      el('div', { role: 'dialog' }),
      el('div', { role: 'alertdialog' }),
      el('div', { role: 'listbox' }),
      el('div', { role: 'menu' }),
    ];
    for (const container of containers) {
      expect(blocksGlobalShortcut(el('button', {}, container), 'm')).toBe(true);
    }
    for (const role of ['tab', 'radio', 'slider']) {
      expect(blocksGlobalShortcut(el('span', { role }), 'Home')).toBe(true);
    }
  });

  it('laisse passer depuis le titre d’une fiche et hors élément', () => {
    const sheet = el('aside', { 'data-slot': 'marker-sheet' });
    expect(blocksGlobalShortcut(el('h2', { 'data-marker-sheet-title': '' }, sheet), 'm')).toBe(
      false,
    );
    expect(blocksGlobalShortcut(el('div', { 'data-slot': 'map' }), 'm')).toBe(false);
    expect(blocksGlobalShortcut(null, 'm')).toBe(false);
  });
});

describe('protections conservées', () => {
  it('considère toujours un bouton comme contrôle pour la suppression de marqueur', () => {
    expect(isInsideSheetOrControl(el('button'))).toBe(true);
    expect(isInsideSheetOrControl(el('div', { role: 'button' }))).toBe(true);
    expect(isInsideSheetOrControl(el('div'))).toBe(false);
  });

  it('reconnaît les champs de saisie mais pas les cases à cocher', () => {
    expect(isTypingTarget(new FakeInput('text'))).toBe(true);
    expect(isTypingTarget(new FakeInput('checkbox'))).toBe(false);
    expect(isTypingTarget(el('textarea'))).toBe(true);
    expect(isTypingTarget(el('div', { role: 'combobox' }))).toBe(true);
  });
});
