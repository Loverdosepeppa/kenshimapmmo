import type { MessageKey } from './messages/fr-FR';
import type { MessageParams } from './types';

export type TextParam = string | number | LocalizedText;

/** Texte à traduire au moment de l'affichage : les modèles et la persistance ne stockent que des clés. */
export type LocalizedText = {
  readonly key: MessageKey;
  readonly params?: Readonly<Record<string, TextParam>>;
};

export function text(key: MessageKey, params?: Readonly<Record<string, TextParam>>): LocalizedText {
  return params ? { key, params } : { key };
}

export function renderText(
  translate: (key: MessageKey, params?: MessageParams) => string,
  value: LocalizedText,
): string {
  if (!value.params) return translate(value.key);
  const params: MessageParams = {};
  for (const [name, param] of Object.entries(value.params)) {
    params[name] = typeof param === 'object' ? renderText(translate, param) : param;
  }
  return translate(value.key, params);
}
