import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearSecondaryError,
  effectiveSaveStatus,
  patchStatus,
  reportSecondaryError,
  resetStatus,
  useSaveStatusStore,
} from './saveStatus';

const status = () => useSaveStatusStore.getState().status;

describe('erreurs des données secondaires', () => {
  beforeEach(() => {
    useSaveStatusStore.setState({ status: { state: 'idle', rejectedCount: 0 } });
  });

  it('rend visible une erreur secondaire même si les marqueurs sont enregistrés', () => {
    patchStatus({ state: 'saved' });
    reportSecondaryError('annotations', 'Écriture impossible.');
    const shown = effectiveSaveStatus(status());
    expect(shown.state).toBe('error');
    expect(shown.message).toBe('Écriture impossible.');
    expect(shown.summary).toBeTruthy();
  });

  it('cumule le message des marqueurs et des données secondaires', () => {
    patchStatus({ state: 'error', message: 'Marqueurs.', summary: 'résumé' });
    reportSecondaryError('multiplayer', 'Joueurs.');
    const shown = effectiveSaveStatus(status());
    expect(shown.message).toBe('Marqueurs. Joueurs.');
    expect(shown.summary).toBe('résumé');
  });

  it('garde l’état de conflit et son bouton de résolution', () => {
    patchStatus({ state: 'conflict', message: 'Conflit.' });
    reportSecondaryError('customFilters', 'Filtres.');
    expect(effectiveSaveStatus(status())).toMatchObject({
      state: 'conflict',
      message: 'Conflit. Filtres.',
    });
  });

  it('efface l’erreur après réussite et revient au statut des marqueurs', () => {
    patchStatus({ state: 'saved' });
    reportSecondaryError('annotations', 'Erreur.');
    clearSecondaryError('annotations');
    expect(status().secondaryErrors).toBeUndefined();
    expect(effectiveSaveStatus(status()).state).toBe('saved');
  });

  it('survit au redémarrage du moteur des marqueurs et aux changements de statut', () => {
    reportSecondaryError('annotations', 'Erreur.');
    resetStatus();
    patchStatus({ state: 'saving' });
    expect(status().secondaryErrors).toEqual({ annotations: 'Erreur.' });
  });
});
