import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
  };

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Unhandled UI error:', error, info);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-dvh flex-col items-center justify-center bg-[var(--bg-canvas)] px-6 text-center text-[var(--text-primary)]">
          <h1 className="text-xl font-semibold tracking-tight">iSecrets</h1>
          <p className="mt-2 max-w-xs text-sm text-[var(--text-secondary)]">
            Une erreur inattendue est survenue. Rechargez la page.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 h-11 rounded-xl bg-[var(--accent-bg)] px-6 text-sm font-medium text-[var(--accent-fg)] transition-opacity hover:opacity-90"
          >
            Recharger
          </button>
        </main>
      );
    }

    return this.props.children;
  }
}
