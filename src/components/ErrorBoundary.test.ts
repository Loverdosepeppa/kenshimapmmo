import { createElement, isValidElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import { ErrorBoundary } from './ErrorBoundary';

describe('ErrorBoundary', () => {
  afterEach(() => {
    useSettingsStore.setState({ locale: 'fr-FR' });
  });

  it('passe en écran de secours sur une erreur de rendu', () => {
    expect(ErrorBoundary.getDerivedStateFromError()).toEqual({ failed: true });
  });

  it('rend les enfants tant qu’aucune erreur ne survient', () => {
    const boundary = new ErrorBoundary({ children: createElement('p', null, 'carte') });
    expect(renderToStaticMarkup(boundary.render())).toBe('<p>carte</p>');
  });

  it('affiche un écran accessible avec « Recharger » et « Réinitialiser les préférences »', () => {
    useSettingsStore.setState({ locale: 'fr-FR' });
    const boundary = new ErrorBoundary({ children: null });
    boundary.state = { failed: true };
    const screen = boundary.render();
    expect(isValidElement(screen)).toBe(true);
    const html = renderToStaticMarkup(screen);
    expect(html).toContain('role="alert"');
    expect(html).toContain('Recharger la page');
    expect(html).toContain('Réinitialiser les préférences d&#x27;affichage');
    expect(html.match(/<button/g)).toHaveLength(2);
  });
});
