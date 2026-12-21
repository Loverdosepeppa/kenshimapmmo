/**
 * Codes portés par le `message` des règles Zod personnalisées. Ce ne sont pas des textes : l'interface
 * les traduit au moment de l'affichage (`describeIssue`).
 */
export const ISSUE_CODES = {
  forbiddenValue: 'forbiddenValue',
  reservedId: 'reservedId',
  inconsistentDates: 'inconsistentDates',
  invalidPosition: 'invalidPosition',
  invalidColor: 'invalidColor',
} as const;

export type IssueCode = (typeof ISSUE_CODES)[keyof typeof ISSUE_CODES];

const KNOWN = new Set<string>(Object.values(ISSUE_CODES));

export function isIssueCode(value: unknown): value is IssueCode {
  return typeof value === 'string' && KNOWN.has(value);
}
