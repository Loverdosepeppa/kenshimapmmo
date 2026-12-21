import { frFR, type MessageCatalog } from './messages/fr-FR';
import type { LocaleId } from './types';

/** Seul catalogue embarqué : référence des clés et texte de secours. Les autres sont chargés à la demande. */
export const FALLBACK_LOCALE = 'fr-FR' satisfies LocaleId;

type LazyLocaleId = Exclude<LocaleId, typeof FALLBACK_LOCALE>;

// `import()` charge un module par une balise <script> (CSP `script-src 'self'`), jamais par `fetch`.
const LOADERS: Record<LazyLocaleId, () => Promise<MessageCatalog>> = {
  'en-GB': () => import('./messages/en-GB').then((m) => m.enGB),
  'en-US': () => import('./messages/en-US').then((m) => m.enUS),
  'es-ES': () => import('./messages/es-ES').then((m) => m.esES),
  'es-419': () => import('./messages/es-419').then((m) => m.es419),
  'ru-RU': () => import('./messages/ru-RU').then((m) => m.ruRU),
  'uk-UA': () => import('./messages/uk-UA').then((m) => m.ukUA),
  'it-IT': () => import('./messages/it-IT').then((m) => m.itIT),
  'pt-PT': () => import('./messages/pt-PT').then((m) => m.ptPT),
  'pt-BR': () => import('./messages/pt-BR').then((m) => m.ptBR),
  'tr-TR': () => import('./messages/tr-TR').then((m) => m.trTR),
};

const loaded = new Map<LocaleId, MessageCatalog>([[FALLBACK_LOCALE, frFR]]);
const pending = new Map<LocaleId, Promise<MessageCatalog>>();

export function loadedCatalog(locale: LocaleId): MessageCatalog | undefined {
  return loaded.get(locale);
}

export function isLocaleLoaded(locale: LocaleId): boolean {
  return loaded.has(locale);
}

export function loadCatalog(locale: LocaleId): Promise<MessageCatalog> {
  const ready = loaded.get(locale);
  if (ready) return Promise.resolve(ready);
  let promise = pending.get(locale);
  if (!promise) {
    const loader = LOADERS[locale as LazyLocaleId];
    if (!loader) return Promise.reject(new RangeError(`Langue inconnue : ${locale}`));
    promise = loader()
      .then((catalog) => {
        loaded.set(locale, catalog);
        return catalog;
      })
      .finally(() => pending.delete(locale));
    pending.set(locale, promise);
  }
  return promise;
}

export async function ensureLocaleLoaded(locale: LocaleId): Promise<void> {
  await loadCatalog(locale);
}
