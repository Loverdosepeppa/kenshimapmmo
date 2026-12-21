import { describe, expect, it } from 'vitest';
import { insertBackup, MAX_BACKUPS, type LocalBackup } from './multiplayer';

function backup(index: number, automatic = false): LocalBackup {
  const day = String(index + 1).padStart(2, '0');
  return {
    id: `b${index}`,
    name: automatic ? `Auto ${index}` : `Manuelle ${index}`,
    createdAt: `2026-01-${day}T00:00:00.000Z`,
    summary: { markers: 0, players: 0, factions: 0 },
    payload: {},
    ...(automatic ? { automatic: true } : {}),
  };
}

const incoming: LocalBackup = { ...backup(30, true), createdAt: '2026-03-01T00:00:00.000Z' };

describe('insertBackup', () => {
  it('ajoute sans rien évincer sous la limite', () => {
    const result = insertBackup([backup(0), backup(1)], incoming);
    expect(result.evicted).toEqual([]);
    expect(result.backups.map((b) => b.id)).toEqual(['b30', 'b1', 'b0']);
  });

  it('évince la plus ancienne sauvegarde automatique avant une sauvegarde nommée', () => {
    const list = Array.from({ length: MAX_BACKUPS }, (_, i) => backup(i, i === 5 || i === 9));
    const result = insertBackup(list, incoming);
    expect(result.evicted.map((b) => b.id)).toEqual(['b5']);
    expect(result.backups).toHaveLength(MAX_BACKUPS);
    expect(result.backups.some((b) => b.id === 'b0')).toBe(true);
  });

  it('n’évince la plus ancienne sauvegarde nommée que si toutes sont manuelles', () => {
    const list = Array.from({ length: MAX_BACKUPS }, (_, i) => backup(i));
    const result = insertBackup(list, incoming);
    expect(result.evicted.map((b) => b.id)).toEqual(['b0']);
    expect(result.backups).toHaveLength(MAX_BACKUPS);
  });

  it('remplace une sauvegarde de même identifiant sans éviction', () => {
    const list = Array.from({ length: MAX_BACKUPS }, (_, i) => backup(i));
    const result = insertBackup(list, { ...backup(3), name: 'Renommée' });
    expect(result.evicted).toEqual([]);
    expect(result.backups.find((b) => b.id === 'b3')?.name).toBe('Renommée');
  });
});
