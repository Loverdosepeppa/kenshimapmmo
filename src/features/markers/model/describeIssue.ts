import type { z } from 'zod';
import type { MessageKey } from '@/i18n/messages/fr-FR';
import { text, type LocalizedText, type TextParam } from '@/i18n/text';
import { isIssueCode, type IssueCode } from '@/lib/validationIssues';

const FIELD_KEYS: Readonly<Record<string, MessageKey>> = {
  id: 'issue.field.id',
  name: 'issue.field.name',
  description: 'issue.field.description',
  position: 'issue.field.position',
  shape: 'issue.field.shape',
  color: 'issue.field.color',
  size: 'issue.field.size',
  category: 'issue.field.category',
  status: 'issue.field.status',
  icon: 'issue.field.icon',
  iconColor: 'issue.field.iconColor',
  labelPosition: 'issue.field.labelPosition',
  labelSize: 'issue.field.labelSize',
  labelColor: 'issue.field.labelColor',
  labelFont: 'issue.field.labelFont',
  ownerPlayerIds: 'issue.field.ownerPlayerIds',
  factionIds: 'issue.field.factionIds',
  tags: 'issue.field.tags',
  createdAt: 'issue.field.createdAt',
  updatedAt: 'issue.field.updatedAt',
};

const CODE_KEYS: Readonly<Record<IssueCode, MessageKey>> = {
  forbiddenValue: 'issue.forbiddenValue',
  reservedId: 'issue.reservedId',
  inconsistentDates: 'issue.inconsistentDates',
  invalidPosition: 'issue.invalidPosition',
  invalidColor: 'issue.invalidColor',
};

function fieldValue(raw: unknown, field: string): unknown {
  return typeof raw === 'object' && raw !== null
    ? (raw as Record<string, unknown>)[field]
    : undefined;
}

function typeKey(expected: string, missing: boolean): MessageKey {
  if (missing) return 'issue.missing';
  switch (expected) {
    case 'int':
      return 'issue.expectedInteger';
    case 'number':
      return 'issue.expectedNumber';
    case 'string':
      return 'issue.expectedText';
    default:
      return 'issue.invalidType';
  }
}

/** Raison lisible du premier problème d'un marqueur, à traduire à l'affichage. */
export function describeIssue(issue: z.core.$ZodIssue, raw?: unknown): LocalizedText {
  const name = String(issue.path[0] ?? '');
  if (name === '') return text('issue.notAMarker');
  const field: TextParam = Object.hasOwn(FIELD_KEYS, name) ? text(FIELD_KEYS[name]!) : name;
  const about = (key: MessageKey, extra: Record<string, TextParam> = {}) =>
    text(key, { field, ...extra });

  if (isIssueCode(issue.message)) return about(CODE_KEYS[issue.message]);
  switch (issue.code) {
    case 'invalid_type':
      return about(
        typeKey(
          String(issue.expected),
          issue.path.length === 1 && fieldValue(raw, name) === undefined,
        ),
      );
    case 'invalid_value':
      return about('issue.unknownValue');
    case 'too_big':
      if (issue.origin === 'string') return about('issue.tooLong', { max: Number(issue.maximum) });
      if (issue.origin === 'array') return about('issue.tooMany', { max: Number(issue.maximum) });
      return about('issue.tooBig', { max: Number(issue.maximum) });
    case 'too_small':
      if (issue.origin === 'string' && issue.minimum === 1) return about('issue.empty');
      return about('issue.tooSmall', { min: Number(issue.minimum) });
    case 'invalid_format':
      return about(issue.format === 'datetime' ? 'issue.invalidDate' : 'issue.invalidValue');
    default:
      return about('issue.invalidValue');
  }
}
