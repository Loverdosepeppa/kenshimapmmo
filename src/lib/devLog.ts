/** Trace en développement une erreur gérée par un repli silencieux ; rien en production. */
export function logDevError(context: string, error: unknown): void {
  if (import.meta.env.DEV && import.meta.env.MODE !== 'test') {
    console.error(`[kenshi-map] ${context}`, error);
  }
}
