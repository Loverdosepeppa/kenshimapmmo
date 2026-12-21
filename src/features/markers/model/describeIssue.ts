import type { z } from 'zod';

const FIELD_LABELS: Record<string, string> = {
  id: 'identifiant',
  name: 'nom',
  description: 'description',
  position: 'position',
  shape: 'forme',
  color: 'couleur',
  size: 'taille',
  category: 'catégorie',
  status: 'statut',
  icon: 'icône',
  iconColor: "couleur de l'icône",
  labelPosition: 'position du libellé',
  labelSize: 'taille du libellé',
  labelColor: 'couleur du libellé',
  labelFont: 'police du libellé',
  ownerPlayerIds: 'joueurs propriétaires',
  factionIds: 'factions',
  tags: 'filtres personnalisés',
  createdAt: 'date de création',
  updatedAt: 'date de modification',
};

function fieldValue(raw: unknown, field: string): unknown {
  return typeof raw === 'object' && raw !== null
    ? (raw as Record<string, unknown>)[field]
    : undefined;
}

function describeType(label: string, expected: string, missing: boolean): string {
  if (missing) return `${label} : valeur manquante`;
  switch (expected) {
    case 'int':
      return `${label} : nombre entier attendu`;
    case 'number':
      return `${label} : nombre attendu`;
    case 'string':
      return `${label} : texte attendu`;
    default:
      return `${label} : type de valeur invalide`;
  }
}

export function describeIssue(issue: z.core.$ZodIssue, raw?: unknown): string {
  const field = String(issue.path[0] ?? '');
  if (field === '') return 'ce n’est pas un marqueur';
  const label = FIELD_LABELS[field] ?? field;
  switch (issue.code) {
    case 'invalid_type':
      return describeType(
        label,
        String(issue.expected),
        issue.path.length === 1 && fieldValue(raw, field) === undefined,
      );
    case 'invalid_value':
      return `${label} : valeur non reconnue`;
    case 'too_big':
      return issue.origin === 'string'
        ? `${label} : trop long (${String(issue.maximum)} caractères maximum)`
        : `${label} : valeur trop grande (maximum ${String(issue.maximum)})`;
    case 'too_small':
      if (issue.origin === 'string' && issue.minimum === 1)
        return `${label} : ne doit pas être vide`;
      return `${label} : valeur trop petite (minimum ${String(issue.minimum)})`;
    case 'invalid_format':
      return issue.format === 'datetime'
        ? `${label} : date invalide (format ISO 8601 attendu)`
        : issue.message;
    default:
      return issue.message;
  }
}
