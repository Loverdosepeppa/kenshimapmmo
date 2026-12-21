import { describe, expect, it } from 'vitest';
import { mergeLists, mergeMaps } from './threeWayMerge';

const same = (a: string | undefined, b: string | undefined) => a === b;
const map = (entries: Record<string, string>) => new Map(Object.entries(entries));

describe('mergeMaps', () => {
  it('prend la version relue des entrées non modifiées localement', () => {
    const base = map({ a: 'a1', b: 'b1', c: 'c1' });
    const local = map({ a: 'a1', b: 'b1', c: 'c1' });
    const remote = map({ a: 'a2', c: 'c1', d: 'd1' });
    expect(Object.fromEntries(mergeMaps(base, local, remote, same))).toEqual({
      a: 'a2',
      c: 'c1',
      d: 'd1',
    });
  });

  it('conserve les ajouts, modifications et suppressions locales', () => {
    const base = map({ a: 'a1', b: 'b1' });
    const local = map({ a: 'a-local', n: 'n1' });
    const remote = map({ a: 'a-remote', b: 'b1', r: 'r1' });
    expect(Object.fromEntries(mergeMaps(base, local, remote, same))).toEqual({
      a: 'a-local',
      n: 'n1',
      r: 'r1',
    });
  });
});

describe('mergeLists', () => {
  it('ajoute les éléments relus et retire ceux supprimés ailleurs', () => {
    expect(mergeLists(['A', 'B'], ['A', 'B'], ['A', 'C'])).toEqual(['A', 'C']);
  });

  it('garde les ajouts locaux et applique les suppressions locales', () => {
    expect(mergeLists(['A', 'B'], ['B', 'L'], ['A', 'B', 'R'])).toEqual(['B', 'R', 'L']);
  });

  it('ne duplique pas un élément ajouté des deux côtés', () => {
    expect(mergeLists([], ['X'], ['X'])).toEqual(['X']);
  });
});
