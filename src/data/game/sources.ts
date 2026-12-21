const SOURCE_LABELS: Readonly<Record<string, string>> = {
  'mapping-resources': 'Kenshi Mapping Resources',
};

export function gameSourceLabel(source: string): string {
  return SOURCE_LABELS[source] ?? source;
}
