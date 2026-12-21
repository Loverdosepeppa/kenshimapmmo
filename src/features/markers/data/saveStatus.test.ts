import { beforeEach, describe, expect, it } from 'vitest';
import { translateText } from '@/i18n';
import { text } from '@/i18n/text';
import {
  clearSecondaryError,
  effectiveSaveStatus,
  errorDetail,
  patchStatus,
  reportSecondaryError,
  resetStatus,
  TransactionFailure,
  useSaveStatusStore,
} from './saveStatus';

const status = () => useSaveStatusStore.getState().status;

const writeFailed = text('status.secondaryWriteFailed', {
  label: text('status.secondary.annotations'),
  detail: 'QuotaExceededError',
});
const markersFailed = text('status.writeFailed', { detail: 'QuotaExceededError' });
const conflict = text('status.conflictDetail', { count: 2 });
const filtersFailed = text('status.secondaryLoadFailed', {
  label: text('status.secondary.customFilters'),
  detail: text('status.unknownError'),
});

describe('erreurs des données secondaires', () => {
  beforeEach(() => {
    useSaveStatusStore.setState({ status: { state: 'idle', rejectedCount: 0 } });
  });

  it('rend visible une erreur secondaire même si les marqueurs sont enregistrés', () => {
    patchStatus({ state: 'saved' });
    reportSecondaryError('annotations', writeFailed);
    const shown = effectiveSaveStatus(status());
    expect(shown.state).toBe('error');
    expect(shown.messages).toEqual([writeFailed]);
    expect(shown.summary).toEqual(text('status.secondarySummary'));
  });

  it('cumule le message des marqueurs et des données secondaires', () => {
    const summary = text('status.unsavedSummary');
    patchStatus({ state: 'error', message: markersFailed, summary });
    reportSecondaryError('multiplayer', writeFailed);
    const shown = effectiveSaveStatus(status());
    expect(shown.messages).toEqual([markersFailed, writeFailed]);
    expect(shown.summary).toEqual(summary);
  });

  it('garde l’état de conflit et son bouton de résolution', () => {
    patchStatus({ state: 'conflict', message: conflict });
    reportSecondaryError('customFilters', filtersFailed);
    expect(effectiveSaveStatus(status())).toMatchObject({
      state: 'conflict',
      messages: [conflict, filtersFailed],
    });
  });

  it('efface l’erreur après réussite et revient au statut des marqueurs', () => {
    patchStatus({ state: 'saved' });
    reportSecondaryError('annotations', writeFailed);
    clearSecondaryError('annotations');
    expect(status().secondaryErrors).toBeUndefined();
    expect(effectiveSaveStatus(status())).toMatchObject({ state: 'saved', messages: [] });
  });

  it('survit au redémarrage du moteur des marqueurs et aux changements de statut', () => {
    reportSecondaryError('annotations', writeFailed);
    resetStatus();
    patchStatus({ state: 'saving' });
    expect(status().secondaryErrors).toEqual({ annotations: writeFailed });
  });

  it('ne republie pas une erreur identique', () => {
    reportSecondaryError('annotations', writeFailed);
    const before = status();
    reportSecondaryError('annotations', { ...writeFailed });
    expect(status()).toBe(before);
  });
});

describe('détail des erreurs', () => {
  it('garde le message du navigateur et traduit les cas sans message', () => {
    expect(errorDetail(new DOMException('quota', 'QuotaExceededError'))).toBe('quota');
    expect(errorDetail(undefined)).toEqual(text('status.unknownError'));
    expect(errorDetail(new TransactionFailure('aborted'))).toEqual(
      text('status.transactionAborted'),
    );
    expect(errorDetail(new TransactionFailure('failed'))).toEqual(text('status.transactionFailed'));
  });

  it('rend les messages imbriqués dans la langue demandée', () => {
    expect(translateText('fr-FR', filtersFailed)).toBe(
      'Lecture locale impossible pour les filtres personnalisés (erreur inconnue). Nouvel essai à la prochaine modification.',
    );
  });
});
