import { describe, expect, it } from 'vitest';
import { FORBIDDEN_KEYS, isForbiddenKey } from './forbiddenKeys';

describe('isForbiddenKey', () => {
  it.each(['__proto__', 'constructor', 'prototype', 'toString', 'valueOf', 'hasOwnProperty'])(
    'interdit %s',
    (key) => {
      expect(isForbiddenKey(key)).toBe(true);
    },
  );

  it.each(['id', 'name', 'Constructor', '__PROTO__', ' constructor', 'constructor ', ''])(
    'autorise %j',
    (key) => {
      expect(isForbiddenKey(key)).toBe(false);
    },
  );

  it('expose exactement les clés interdites documentées', () => {
    expect([...FORBIDDEN_KEYS].sort()).toEqual(
      ['__proto__', 'constructor', 'hasOwnProperty', 'prototype', 'toString', 'valueOf'].sort(),
    );
  });
});
