import { TriangleAlert } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { clearStoredPreferences } from '@/features/settings/model/settings';
import { tCurrent, type MessageKey } from '@/i18n';
import { frFR } from '@/i18n/messages/fr-FR';
import { Button } from './ui/button';

type ErrorBoundaryProps = { children: ReactNode };
type ErrorBoundaryState = { failed: boolean };

// L'erreur peut venir du store des réglages lui-même : repli sur le catalogue français.
function text(key: MessageKey): string {
  try {
    return tCurrent(key);
  } catch {
    const fallback = frFR[key];
    return typeof fallback === 'string' ? fallback : key;
  }
}

function reload(): void {
  window.location.reload();
}

function resetPreferencesAndReload(): void {
  clearStoredPreferences();
  reload();
}

function ErrorScreen() {
  return (
    <main
      role="alert"
      className="grid min-h-dvh place-items-center bg-ink p-6 text-sand"
      aria-labelledby="error-boundary-title"
    >
      <div className="grid max-w-md gap-4 rounded-md border border-rule bg-ink-raised p-6">
        <h1
          id="error-boundary-title"
          className="flex items-center gap-2 text-base font-semibold text-sand"
        >
          <TriangleAlert aria-hidden className="size-5 shrink-0 text-rust" />
          {text('errorBoundary.title')}
        </h1>
        <p className="m-0 text-sm text-ochre">{text('errorBoundary.body')}</p>
        <div className="flex flex-wrap gap-2">
          <Button autoFocus onClick={reload}>
            {text('errorBoundary.reload')}
          </Button>
          <Button variant="outline" onClick={resetPreferencesAndReload}>
            {text('errorBoundary.resetPreferences')}
          </Button>
        </div>
      </div>
    </main>
  );
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    if (import.meta.env.DEV) console.error(error, info.componentStack);
  }

  render() {
    return this.state.failed ? <ErrorScreen /> : this.props.children;
  }
}
