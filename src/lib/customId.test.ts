import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCustomId } from './customId';

describe('createCustomId', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('préfixe un UUID et ne produit pas deux fois le même identifiant', () => {
    const a = createCustomId('custom');
    const b = createCustomId('custom');
    expect(a).toMatch(/^custom-[0-9a-f-]{36}$/);
    expect(a).not.toBe(b);
  });

  it('se replie sans crypto.randomUUID (contexte non sécurisé)', () => {
    vi.stubGlobal('crypto', {});
    const id = createCustomId('custom-icons');
    expect(id).toMatch(/^custom-icons-[0-9a-z]+-[0-9a-z]+$/);
    expect(id.length).toBeLessThanOrEqual(64);
  });
});
