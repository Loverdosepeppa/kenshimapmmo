import { beforeAll, describe, expect, it } from 'vitest';
import { ensureLocaleLoaded, translate, translateText, type LocaleId } from '@/i18n';
import { text, type LocalizedText } from '@/i18n/text';
import { formatShortcutLabel } from '@/lib/shortcuts/whitelist';
import { parseStoredMarker } from '../model/marker';
import { EXPORT_FORMAT, exportFileName } from './exportMarkers';
import { analyzeImport, describeInvalid } from './importMarkers';
import {
  effectiveSaveStatus,
  errorDetail,
  TransactionFailure,
  type SaveStatus,
} from './saveStatus';

const FRENCH =
  /[àâçéèêëîïôûùüœ]|\b(?:marqueurs?|identifiant|valeur|attendu|doit|vide|double|sans|base locale|enregistr\w*|lieux?|suivi|joueurs?|écriture|lecture|nouvel essai|Suppr|Début|Maj)\b/i;

// Le turc emploie aussi « ç » et « ü » : seuls les accents propres au français trahissent un oubli.
const FRENCH_IN_TURKISH =
  /[àâéèêëîïôûùœ]|\b(?:marqueurs?|identifiant|valeur|attendu|doit|vide|double|sans|base locale|enregistr\w*|lieux?|suivi|joueurs?|écriture|lecture|nouvel essai|Suppr|Début|Maj)\b/i;

const T0 = '2026-01-01T00:00:00.000Z';

function rawMarker(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'm1',
    name: 'Base',
    description: '',
    position: { u: 0.5, v: 0.25 },
    shape: 'circle',
    color: '#b4532a',
    size: 16,
    category: 'base',
    status: 'none',
    icon: 'none',
    iconColor: '#f5f5f5',
    tags: [],
    createdAt: T0,
    updatedAt: T0,
    ...overrides,
  };
}

const INVALID_MARKERS: Record<string, unknown>[] = [
  rawMarker({ id: '' }),
  rawMarker({ name: '' }),
  rawMarker({ name: 'x'.repeat(500) }),
  rawMarker({ position: { u: 2, v: 0 } }),
  rawMarker({ color: 'rouge' }),
  rawMarker({ labelColor: 'transparent' }),
  rawMarker({ size: 3 }),
  rawMarker({ size: 99 }),
  rawMarker({ size: 12.5 }),
  rawMarker({ shape: 'hexagone' }),
  rawMarker({ status: '__proto__' }),
  rawMarker({ id: 'loc-1' }),
  rawMarker({ updatedAt: '2025-01-01T00:00:00.000Z' }),
  rawMarker({ createdAt: 'hier' }),
  rawMarker({ tags: Array.from({ length: 30 }, (_, i) => `t${i}`) }),
  rawMarker({ name: undefined }),
  rawMarker({ name: 42 }),
  rawMarker({ unknownField: true, labelSize: '12' }),
  'pas un objet' as unknown as Record<string, unknown>,
];

function reasonsFor(locale: LocaleId): string[] {
  return INVALID_MARKERS.map((raw) => {
    const parsed = parseStoredMarker(raw);
    if (parsed.ok) throw new Error(`marqueur accepté à tort : ${JSON.stringify(raw)}`);
    return translateText(locale, parsed.reason);
  });
}

describe('messages localisés (aucun français hors fr-FR)', () => {
  beforeAll(async () => {
    await Promise.all((['en-GB', 'en-US', 'ru-RU', 'tr-TR'] as const).map(ensureLocaleLoaded));
  });

  it('décrit chaque raison de rejet d’un marqueur sans français en en-GB', () => {
    const reasons = reasonsFor('en-GB');
    for (const reason of reasons) expect(reason).not.toMatch(FRENCH);
    expect(reasons).toContain('name: must not be empty');
    expect(reasons).toContain('colour: invalid colour (#rrggbb format expected)');
    expect(reasons).toContain('position: X and Y must be between 0 and 1');
    expect(reasons).toContain('not a marker');
  });

  it('décrit chaque raison de rejet d’un marqueur en turc pour tr-TR', () => {
    const reasons = reasonsFor('tr-TR');
    for (const reason of reasons) expect(reason).not.toMatch(FRENCH_IN_TURKISH);
    expect(reasons).toContain('ad: boş olmamalı');
    expect(reasons).toContain('bir işaretçi değil');
  });

  it('garde les mêmes raisons en français pour fr-FR', () => {
    expect(reasonsFor('fr-FR')).toContain('nom : ne doit pas être vide');
  });

  it('rend en anglais les raisons de rejet d’un import (identifiant en double compris)', () => {
    const file = JSON.stringify({
      format: EXPORT_FORMAT,
      schemaVersion: 5,
      markers: [rawMarker(), rawMarker(), rawMarker({ id: 'm2', name: '' })],
    });
    const result = analyzeImport(file, {});
    if (!result.ok) throw new Error(result.code);
    const lines = describeInvalid(result.invalid).lines.map((line) => translateText('en-GB', line));
    expect(lines).toEqual(['#2: duplicate ID', '#3: name: must not be empty']);
    for (const line of lines) expect(line).not.toMatch(FRENCH);
  });

  it('rend en anglais tous les messages de la barre d’état', () => {
    const messages: LocalizedText[] = [
      text('status.unavailable'),
      text('status.unavailableSummary'),
      text('status.unsavedSummary'),
      text('status.secondarySummary'),
      text('status.writeFailed', { detail: errorDetail(new TransactionFailure('aborted')) }),
      text('status.internalFailed', { detail: errorDetail(null) }),
      text('status.conflictDetail', { count: 1 }),
      text('status.conflictDetail', { count: 3 }),
      text('status.dbRecreated', { count: 2 }),
      text('status.rejectedReason', { id: text('status.noId'), reason: text('issue.notAMarker') }),
      ...(['annotations', 'multiplayer', 'customFilters', 'customCategories'] as const).flatMap(
        (store) => [
          text('status.secondaryWriteFailed', {
            label: text(`status.secondary.${store}`),
            detail: errorDetail(new TransactionFailure('failed')),
          }),
          text('status.secondaryLoadFailed', {
            label: text(`status.secondary.${store}`),
            detail: errorDetail(undefined),
          }),
        ],
      ),
    ];
    for (const message of messages) expect(translateText('en-GB', message)).not.toMatch(FRENCH);
    expect(translateText('en-GB', text('status.conflictDetail', { count: 3 }))).toBe(
      '3 markers conflict with another tab: please resolve them.',
    );
  });

  it('cumule les messages affichés dans la langue courante', () => {
    const status: SaveStatus = {
      state: 'error',
      message: text('status.unavailable'),
      summary: text('status.unavailableSummary'),
      rejectedCount: 0,
      secondaryErrors: {
        annotations: text('status.secondaryWriteFailed', {
          label: text('status.secondary.annotations'),
          detail: 'QuotaExceededError',
        }),
      },
    };
    const shown = effectiveSaveStatus(status);
    const rendered = shown.messages.map((m) => translateText('en-GB', m)).join(' ');
    expect(rendered).toBe(
      'Local saving unavailable Could not save location tracking locally (QuotaExceededError). The data is kept in memory; another attempt will be made at your next change.',
    );
    expect(translateText('en-GB', shown.summary!)).toBe('local database unavailable');
  });

  it('nomme le fichier exporté dans la langue de l’interface', () => {
    const day = new Date(2026, 11, 21);
    const en =
      (locale: LocaleId): Parameters<typeof exportFileName>[1] =>
      (key, params) =>
        translate(locale, key, params);
    expect(exportFileName(day, en('en-GB'))).toBe('kenshi-map-markers-2026-12-21.json');
    expect(exportFileName(day, en('fr-FR'))).toBe('kenshi-map-marqueurs-2026-12-21.json');
    expect(exportFileName(day, en('tr-TR'))).toBe('kenshi-map-isaretciler-2026-12-21.json');
  });

  it('nomme les touches des raccourcis dans la langue de l’interface', () => {
    const label = (locale: LocaleId, id: string) =>
      formatShortcutLabel(id, (key, params) => translate(locale, key, params));
    expect(['Shift+P', 'Delete', 'Home', 'm'].map((id) => label('fr-FR', id))).toEqual([
      'Maj + P',
      'Suppr',
      'Début',
      'M',
    ]);
    expect(['Shift+P', 'Delete', 'Home', 'm'].map((id) => label('en-GB', id))).toEqual([
      'Shift + P',
      'Delete',
      'Home',
      'M',
    ]);
    expect(['Shift+P', 'Delete', 'Home', 'm'].map((id) => label('tr-TR', id))).toEqual([
      'Shift + P',
      'Delete',
      'Home',
      'M',
    ]);
    expect(label('en-US', null as unknown as string)).toBe('');
  });
});
