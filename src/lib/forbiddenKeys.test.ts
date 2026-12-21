import { describe, expect, it } from 'vitest';
import { FORBIDDEN_KEYS, isForbiddenKey } from './forbiddenKeys';

describe('isForbiddenKey', () => {
  const DOCUMENTED = [
    '__proto__',
    'constructor',
    'prototype',
    'toString',
    'valueOf',
    'hasOwnProperty',
    'toLocaleString',
    'isPrototypeOf',
    'propertyIsEnumerable',
    '__defineGetter__',
    '__defineSetter__',
    '__lookupGetter__',
    '__lookupSetter__',
  ];

  it.each(DOCUMENTED)('interdit %s', (key) => {
    expect(isForbiddenKey(key)).toBe(true);
  });

  it.each(['id', 'name', 'Constructor', '__PROTO__', ' constructor', 'constructor ', ''])(
    'autorise %j',
    (key) => {
      expect(isForbiddenKey(key)).toBe(false);
    },
  );

  it('expose exactement les clés interdites documentées', () => {
    expect([...FORBIDDEN_KEYS].sort()).toEqual([...DOCUMENTED].sort());
  });

  it('couvre toutes les propriétés héritées de Object.prototype', () => {
    for (const key of Object.getOwnPropertyNames(Object.prototype)) {
      expect(isForbiddenKey(key), key).toBe(true);
    }
  });
});
