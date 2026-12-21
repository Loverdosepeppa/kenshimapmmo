import { describe, expect, it } from 'vitest';
import { groupStep, radioTabIndex, tabStopIndex, wrapIndex } from './keyboardGroup';

const key = (
  name: string,
  modifiers: Partial<Record<'ctrlKey' | 'altKey' | 'metaKey' | 'shiftKey', boolean>> = {},
) => ({
  key: name,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  shiftKey: false,
  ...modifiers,
});

describe('groupStep', () => {
  it('barre d’outils : seules les flèches gauche et droite déplacent le focus', () => {
    expect(groupStep(key('ArrowRight'), 'horizontal')).toBe(1);
    expect(groupStep(key('ArrowLeft'), 'horizontal')).toBe(-1);
    expect(groupStep(key('ArrowDown'), 'horizontal')).toBeNull();
    expect(groupStep(key('ArrowUp'), 'horizontal')).toBeNull();
    expect(groupStep(key('Home'), 'horizontal')).toBeNull();
  });

  it('groupe radio : les quatre flèches, haut et gauche reculent', () => {
    expect(groupStep(key('ArrowDown'), 'both')).toBe(1);
    expect(groupStep(key('ArrowRight'), 'both')).toBe(1);
    expect(groupStep(key('ArrowUp'), 'both')).toBe(-1);
    expect(groupStep(key('ArrowLeft'), 'both')).toBe(-1);
    expect(groupStep(key('Enter'), 'both')).toBeNull();
  });

  it('ignore les flèches accompagnées d’un modificateur', () => {
    for (const modifier of ['ctrlKey', 'altKey', 'metaKey', 'shiftKey'] as const) {
      expect(groupStep(key('ArrowRight', { [modifier]: true }), 'both')).toBeNull();
    }
  });
});

describe('wrapIndex', () => {
  it('avance et recule en bouclant', () => {
    expect(wrapIndex(3, 0, 1)).toBe(1);
    expect(wrapIndex(3, 2, 1)).toBe(0);
    expect(wrapIndex(3, 0, -1)).toBe(2);
    expect(wrapIndex(3, 1, -1)).toBe(0);
  });

  it('part d’une extrémité si l’index est inconnu, et renvoie -1 pour un groupe vide', () => {
    expect(wrapIndex(4, -1, 1)).toBe(0);
    expect(wrapIndex(4, -1, -1)).toBe(3);
    expect(wrapIndex(0, 0, 1)).toBe(-1);
  });
});

describe('radioTabIndex', () => {
  it('rend tabulable le bouton coché seulement', () => {
    expect(radioTabIndex(true, 2, true)).toBe(0);
    expect(radioTabIndex(false, 0, true)).toBe(-1);
    expect(radioTabIndex(false, 1, true)).toBe(-1);
  });

  it('rend tabulable le premier bouton quand aucun n’est coché', () => {
    expect(radioTabIndex(false, 0, false)).toBe(0);
    expect(radioTabIndex(false, 1, false)).toBe(-1);
  });
});

describe('tabStopIndex', () => {
  it('garde l’élément actif, ou le premier à défaut', () => {
    expect(tabStopIndex(5, 3)).toBe(3);
    expect(tabStopIndex(5, -1)).toBe(0);
    expect(tabStopIndex(5, 9)).toBe(0);
    expect(tabStopIndex(0, 0)).toBe(-1);
  });
});
