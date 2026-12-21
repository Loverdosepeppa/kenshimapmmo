export const BUILTIN_STATUS_IDS = [
  'none',
  'to_explore',
  'in_progress',
  'visited',
  'abandoned',
] as const;

export type BuiltinStatusId = (typeof BUILTIN_STATUS_IDS)[number];

export function isBuiltinStatusId(id: string): id is BuiltinStatusId {
  return (BUILTIN_STATUS_IDS as readonly string[]).includes(id);
}
